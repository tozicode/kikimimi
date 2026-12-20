// 出題画面と結果画面。

import { playEvents, prepareAudio, stopAll } from "../audio/player";
import type { Drill, Rendered } from "../quiz/drills";
import { type Question, QUESTIONS_PER_SESSION, makeQuestion } from "../quiz/session";
import { pitchClass } from "../theory/note";
import { AFTER_CADENCE, type SoundEvent, arpeggio, cadence } from "../theory/voicing";
import { h, mount } from "./dom";
import { showHome } from "./home";
import { addRecord, getHistory } from "./store";

interface Session {
  drill: Drill;
  /** 何問目か（0 始まり） */
  index: number;
  score: number;
  question: Question;
  mistakes: { answer: string; given: string }[];
}

const CHORD_DUR = 2.2;

function chordEvents(notes: number[], at = 0, dur = CHORD_DUR): SoundEvent[] {
  return [{ notes, at, dur }];
}

function render(s: Session, choiceId: string): Rendered {
  return s.drill.render(choiceId, s.question.ctx);
}

/** 出題の音。withCadence なら（ドリルが必要とする場合）カデンツから鳴らす */
function questionEvents(s: Session, withCadence: boolean): SoundEvent[] {
  const notes = render(s, s.question.answer).notes;
  const tonic = s.question.ctx.tonic;
  if (withCadence && s.drill.needsCadence && tonic) {
    return [...cadence(pitchClass(tonic)), ...chordEvents(notes, AFTER_CADENCE)];
  }
  return chordEvents(notes);
}

/** 聴き比べ：正解 → 答えた選択肢 */
function comparisonEvents(s: Session, given: string): SoundEvent[] {
  return [...chordEvents(render(s, s.question.answer).notes, 0, 1.6), ...chordEvents(render(s, given).notes, 2.0, 1.6)];
}

function loadingScreen(message: string, retry?: () => void): void {
  mount(
    h(
      "div",
      { class: "center" },
      h("p", {}, message),
      retry ? h("button", { onclick: retry }, "もう一度試す") : null,
      h("button", { class: "secondary", onclick: showHome }, "ホームへ"),
    ),
  );
}

export async function startQuiz(drill: Drill): Promise<void> {
  loadingScreen("音源を読み込んでいます…");
  try {
    await prepareAudio((done, total) => {
      const p = document.querySelector(".center p");
      if (p) p.textContent = `音源を読み込んでいます…（${done} / ${total}）`;
    });
  } catch {
    loadingScreen("音源を読み込めませんでした。通信状況を確認してください。", () => void startQuiz(drill));
    return;
  }
  const s: Session = {
    drill,
    index: 0,
    score: 0,
    question: makeQuestion(drill, getHistory(), Math.random),
    mistakes: [],
  };
  showQuestion(s);
}

function showQuestion(s: Session): void {
  const { drill } = s;
  const status = h("p", { class: "status" }, "聴いて答えてください");
  const feedback = h("div", { class: "feedback" });
  let answered = false;

  const play = (events: SoundEvent[]) => void playEvents(events);

  const choiceButtons = drill.choices.map((c) =>
    h("button", { class: "choice", "data-id": c.id, onclick: () => answer(c.id) }, c.label),
  );

  const answer = (given: string) => {
    if (answered) return;
    answered = true;
    const correct = given === s.question.answer;
    addRecord({ d: drill.id, a: s.question.answer, g: given, t: Date.now() });
    if (correct) s.score++;
    else s.mistakes.push({ answer: s.question.answer, given });

    for (const b of choiceButtons) {
      const id = b.dataset.id;
      if (id === s.question.answer) b.classList.add("correct");
      else if (id === given) b.classList.add("wrong");
      b.setAttribute("disabled", "");
    }

    const right = render(s, s.question.answer);
    const isLast = s.index + 1 >= QUESTIONS_PER_SESSION;
    const next = h("button", { class: "next", onclick: () => goNext(s) }, isLast ? "結果を見る" : "次へ");

    if (correct) {
      feedback.replaceChildren(
        h("p", { class: "verdict ok" }, "正解！"),
        h("p", { class: "answer-title" }, right.title),
        h("p", { class: "answer-detail" }, right.detail),
        next,
      );
    } else {
      const wrong = render(s, given);
      const compare = () => play(comparisonEvents(s, given));
      feedback.replaceChildren(
        h("p", { class: "verdict ng" }, "不正解"),
        h("p", { class: "label" }, "正解"),
        h("p", { class: "answer-title" }, right.title),
        h("p", { class: "answer-detail" }, right.detail),
        h("p", { class: "label" }, "あなたの答え"),
        h("p", { class: "answer-title dim" }, wrong.title),
        h("p", { class: "answer-detail" }, wrong.detail),
        h("button", { class: "secondary", onclick: compare }, "聴き比べる（正解 → あなたの答え）"),
        next,
      );
      compare();
    }
    status.textContent = "";
  };

  const playButtons = h(
    "div",
    { class: "play-buttons" },
    h("button", { onclick: () => play(questionEvents(s, false)) }, "もう一度"),
    h("button", { onclick: () => play(arpeggio(render(s, s.question.answer).notes)) }, "分散和音"),
    drill.needsCadence ? h("button", { onclick: () => play(questionEvents(s, true)) }, "カデンツから") : null,
  );

  mount(
    h(
      "header",
      { class: "quiz-header" },
      h(
        "button",
        {
          class: "small secondary",
          onclick: () => {
            stopAll();
            showHome();
          },
        },
        "やめる",
      ),
      h("span", { class: "quiz-title" }, drill.title),
      h("span", { class: "progress" }, `${s.index + 1} / ${QUESTIONS_PER_SESSION}`),
    ),
    playButtons,
    status,
    h("div", { class: `choices n${drill.choices.length}` }, choiceButtons),
    feedback,
  );

  play(questionEvents(s, true));
}

function goNext(s: Session): void {
  stopAll();
  if (s.index + 1 >= QUESTIONS_PER_SESSION) {
    showResult(s);
    return;
  }
  const prev = s.question.answer;
  s.index++;
  s.question = makeQuestion(s.drill, getHistory(), Math.random, prev);
  showQuestion(s);
}

function showResult(s: Session): void {
  const label = (id: string) => s.drill.choices.find((c) => c.id === id)?.label ?? id;
  mount(
    h("h1", { class: "result-title" }, s.drill.title),
    h("p", { class: "result-score" }, `${QUESTIONS_PER_SESSION} 問中 ${s.score} 問正解`),
    s.mistakes.length > 0
      ? h(
          "section",
          { class: "mistakes" },
          h("h2", {}, "間違えた問題"),
          h(
            "ul",
            {},
            s.mistakes.map((m) => h("li", {}, `${label(m.answer)} を ${label(m.given)} と答えた`)),
          ),
        )
      : h("p", {}, "全問正解です！"),
    h(
      "div",
      { class: "result-buttons" },
      h("button", { onclick: () => void startQuiz(s.drill) }, "もう一度"),
      h("button", { class: "secondary", onclick: showHome }, "ホームへ"),
    ),
  );
}
