// 出題画面と結果画面。

import { playEvents, prepareAudio, stopAll } from "../audio/player";
import { type Drill, type Rendered, keyName } from "../quiz/drills";
import { type Question, makeQuestion } from "../quiz/session";
import { pitchClass } from "../theory/note";
import { AFTER_CADENCE, type SoundEvent, arpeggio, cadence } from "../theory/voicing";
import { h, mount } from "./dom";
import { showHome } from "./home";
import { addRecord, getHistory, getInstrument } from "./store";

interface Session {
  drill: Drill;
  /** 何問目か（0 始まり） */
  index: number;
  score: number;
  question: Question;
  mistakes: { answer: string[]; given: string[] }[];
}

const CHORD_DUR = 2.2;
/** 進行の書き取りで、コードを鳴らす間隔 */
const PROGRESSION_STEP = 1.2;

function render(s: Session, choiceIds: string[]): Rendered[] {
  return choiceIds.map((id) => s.drill.render(id, s.question.ctx));
}

/** 和音の並びを at 秒後から順に鳴らす。最後の和音は lastDur 秒伸ばす */
function sequence(chords: number[][], at = 0, lastDur = CHORD_DUR): SoundEvent[] {
  return chords.map((notes, i) => ({
    notes,
    at: at + i * PROGRESSION_STEP,
    dur: i === chords.length - 1 ? lastDur : PROGRESSION_STEP - 0.05,
  }));
}

const chordsOf = (s: Session, choiceIds: string[]): number[][] => render(s, choiceIds).flatMap((r) => r.chords);
const answerNotes = (s: Session): number[][] => chordsOf(s, s.question.answer);

/** 出題の音。withCadence なら（ドリルが必要とする場合）カデンツから鳴らす */
function questionEvents(s: Session, withCadence: boolean): SoundEvent[] {
  const { tonic, minor } = s.question.ctx;
  if (withCadence && s.drill.needsCadence && tonic) {
    return [...cadence(pitchClass(tonic), minor), ...sequence(answerNotes(s), AFTER_CADENCE)];
  }
  return sequence(answerNotes(s));
}

/** 聴き比べ：正解 → 答えた選択肢 */
function comparisonEvents(s: Session, given: string[]): SoundEvent[] {
  const right = answerNotes(s);
  const second = (right.length - 1) * PROGRESSION_STEP + 2.0;
  return [
    ...sequence(right, 0, 1.6),
    ...sequence(chordsOf(s, given), second, 1.6),
  ];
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
    await prepareAudio(getInstrument(), (done, total) => {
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

function choiceLabel(drill: Drill, id: string): string {
  return drill.choices.find((c) => c.id === id)?.label ?? id;
}

/** 答え合わせの表示（1 つずつ当てるドリル） */
function singleAnswer(s: Session, given: string[], correct: boolean): HTMLElement[] {
  const [right] = render(s, s.question.answer);
  const rightNodes = [h("p", { class: "answer-title" }, right.title), h("p", { class: "answer-detail" }, right.detail)];
  if (correct) return rightNodes;
  const [wrong] = render(s, given);
  return [
    h("p", { class: "label" }, "正解"),
    ...rightNodes,
    h("p", { class: "label" }, "あなたの答え"),
    h("p", { class: "answer-title dim" }, wrong.title),
    h("p", { class: "answer-detail" }, wrong.detail),
  ];
}

/** 答え合わせの表示（進行の書き取り）。コードごとに 1 行 */
function progressionAnswer(s: Session, given: string[]): HTMLElement[] {
  const wrong = render(s, given);
  return [
    h("p", { class: "label" }, `正解（キー ${keyName(s.question.ctx)}）`),
    h(
      "ol",
      { class: "answer-list" },
      render(s, s.question.answer).map((right, i) =>
        h(
          "li",
          {},
          h("span", { class: "answer-roman" }, right.title),
          h(
            "span",
            {},
            right.detail,
            right.title !== wrong[i].title
              ? h("span", { class: "answer-given" }, `あなたの答え：${wrong[i].title} ${wrong[i].detail}`)
              : null,
          ),
        ),
      ),
    ),
  ];
}

function showQuestion(s: Session): void {
  const { drill } = s;
  const isProgression = drill.length > 1;
  const status = h("p", { class: "status" }, "聴いて答えてください");
  const feedback = h("div", { class: "feedback" });
  const given: string[] = [];
  let answered = false;

  const play = (events: SoundEvent[]) => void playEvents(events);

  const choiceButtons = drill.choices.map((c) =>
    h("button", { class: "choice", "data-id": c.id, onclick: () => choose(c.id) }, c.label, c.note && h("span", { class: "choice-note" }, c.note)),
  );

  // 進行の書き取りの解答欄
  const slots = s.question.answer.map(() => h("span", { class: "slot" }));
  const undo = h("button", { class: "secondary", onclick: () => (given.pop(), updateSlots()) }, "1 つ消す");
  const submit = h("button", { class: "submit", onclick: () => finish() }, "答え合わせ");
  const answerRow = isProgression
    ? h("div", { class: "answer-row" }, h("div", { class: "slots" }, slots), h("div", { class: "slot-buttons" }, undo, submit))
    : null;

  const updateSlots = () => {
    slots.forEach((slot, i) => {
      slot.textContent = i < given.length ? choiceLabel(drill, given[i]) : "";
      slot.classList.toggle("current", i === given.length);
    });
    undo.toggleAttribute("disabled", given.length === 0);
    submit.toggleAttribute("disabled", given.length < drill.length);
  };
  updateSlots();

  const choose = (id: string) => {
    if (answered || given.length >= drill.length) return;
    given.push(id);
    if (isProgression) updateSlots();
    else finish();
  };

  const finish = () => {
    if (answered) return;
    answered = true;
    const { answer } = s.question;
    const correct = answer.every((a, i) => a === given[i]);
    answer.forEach((a, i) => addRecord({ d: drill.id, a, g: given[i], t: Date.now() }));
    if (correct) s.score++;
    else s.mistakes.push({ answer, given });

    for (const b of choiceButtons) {
      if (!isProgression) {
        if (b.dataset.id === answer[0]) b.classList.add("correct");
        else if (b.dataset.id === given[0]) b.classList.add("wrong");
      }
      b.setAttribute("disabled", "");
    }
    if (isProgression) {
      slots.forEach((slot, i) => slot.classList.add(answer[i] === given[i] ? "correct" : "wrong"));
      undo.remove();
      submit.remove();
    }

    const isLast = s.index + 1 >= drill.questions;
    const compare = () => play(comparisonEvents(s, given));
    feedback.replaceChildren(
      h("p", { class: correct ? "verdict ok" : "verdict ng" }, correct ? "正解！" : "不正解"),
      ...(isProgression ? progressionAnswer(s, given) : singleAnswer(s, given, correct)),
      ...(correct ? [] : [h("button", { class: "secondary", onclick: compare }, "聴き比べる（正解 → あなたの答え）")]),
      h("button", { class: "next", onclick: () => goNext(s) }, isLast ? "結果を見る" : "次へ"),
    );
    if (!correct) compare();
    status.textContent = "";
  };

  const playButtons = h(
    "div",
    { class: "play-buttons" },
    h("button", { onclick: () => play(questionEvents(s, false)) }, "もう一度"),
    answerNotes(s).length > 1
      ? h("button", { onclick: () => play(sequence(answerNotes(s).map((notes) => [notes[0]]))) }, "ベースだけ")
      : h("button", { onclick: () => play(arpeggio(answerNotes(s)[0])) }, "分散和音"),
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
      h("span", { class: "progress" }, `${s.index + 1} / ${drill.questions}`),
    ),
    playButtons,
    status,
    answerRow,
    h("div", { class: `choices n${drill.choices.length}` }, choiceButtons),
    feedback,
  );

  play(questionEvents(s, true));
}

function goNext(s: Session): void {
  stopAll();
  if (s.index + 1 >= s.drill.questions) {
    showResult(s);
    return;
  }
  const prev = s.question.answer.at(-1);
  s.index++;
  s.question = makeQuestion(s.drill, getHistory(), Math.random, prev);
  showQuestion(s);
}

function showResult(s: Session): void {
  const label = (ids: string[]) => ids.map((id) => choiceLabel(s.drill, id)).join(" → ");
  mount(
    h("h1", { class: "result-title" }, s.drill.title),
    h("p", { class: "result-score" }, `${s.drill.questions} 問中 ${s.score} 問正解`),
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
