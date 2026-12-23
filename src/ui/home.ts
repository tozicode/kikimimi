// ホーム画面：ドリルの一覧。

import { INSTRUMENTS, type InstrumentId } from "../audio/player";
import { SAMPLE_CREDITS } from "./credits";
import { DRILLS, type Drill, TRACK_NAMES, chordsPerSession, findDrill } from "../quiz/drills";
import { isMastered, recentTally } from "../quiz/stats";
import { h, mount } from "./dom";
import { startListening } from "./listen";
import { startQuiz } from "./quiz";
import { showStats } from "./statsView";
import { getHistory, getInstrument, setInstrument } from "./store";

const EARPHONE_KEY = "kikimimi.earphoneNotice";

const mastered = (drill: Drill) => isMastered(getHistory(), drill.id, chordsPerSession(drill));

/** そのドリルに取り組むのをすすめるか（トラックの先頭か、前のドリルを身に付けていて、自分はまだ） */
function isRecommended(drill: Drill): boolean {
  const i = DRILLS.indexOf(drill);
  const prev = DRILLS[i - 1];
  const prevDone = !prev || prev.track !== drill.track || mastered(prev);
  return prevDone && !mastered(drill);
}

function drillCard(drill: Drill): HTMLElement {
  const t = recentTally(getHistory(), drill.id, chordsPerSession(drill));
  const unit = drill.length > 1 ? "コード" : "問";
  const badge = mastered(drill)
    ? h("span", { class: "badge done" }, "身に付いた")
    : isRecommended(drill)
      ? h("span", { class: "badge next" }, "次はこれ")
      : null;
  return h(
    "button",
    { class: "drill", onclick: () => void startQuiz(drill) },
    h("div", { class: "drill-head" }, h("span", { class: "drill-title" }, drill.title), badge),
    h("div", { class: "drill-desc" }, drill.description),
    t.total > 0 ? h("div", { class: "drill-stat" }, `直近 ${t.total} ${unit}で ${t.correct} ${unit}正解`) : null,
  );
}

function earphoneNotice(): HTMLElement | null {
  if (localStorage.getItem(EARPHONE_KEY)) return null;
  const box = h(
    "div",
    { class: "notice" },
    h("p", {}, "イヤホンでの練習をおすすめします。スマホのスピーカーでは低音（ベース）がほとんど聞こえません。"),
    h(
      "button",
      {
        class: "small",
        onclick: () => {
          localStorage.setItem(EARPHONE_KEY, "1");
          box.remove();
        },
      },
      "わかった",
    ),
  );
  return box;
}

/** 聞き流し（試作。iPhone で画面を消しても鳴り続けるかを確かめるため、まず 1 ドリルだけ） */
function listeningSection(): HTMLElement {
  const drill = findDrill("diatonic-triad");
  return h(
    "section",
    { class: "track" },
    h("h2", {}, "聞き流し（試作）"),
    h(
      "button",
      { class: "drill", onclick: () => void startListening(drill) },
      h("div", { class: "drill-title" }, drill.title),
      h("div", { class: "drill-desc" }, "出題と答えが順に流れる。操作はいらない（約 10 分）"),
    ),
  );
}

/** 音色の切り替え */
function instrumentPicker(): HTMLElement {
  const buttons = (Object.keys(INSTRUMENTS) as InstrumentId[]).map((id) => {
    const button = h(
      "button",
      {
        class: "small",
        "aria-pressed": String(id === getInstrument()),
        onclick: () => {
          setInstrument(id);
          for (const b of buttons) b.setAttribute("aria-pressed", String(b === button));
        },
      },
      INSTRUMENTS[id].label,
    );
    return button;
  });
  return h("div", { class: "instruments", role: "group", "aria-label": "音色" }, h("span", { class: "sub" }, "音色"), buttons);
}

export function showHome(): void {
  const tracks = ([1, 2] as const).map((track) =>
    h(
      "section",
      { class: "track" },
      h("h2", {}, TRACK_NAMES[track]),
      DRILLS.filter((d) => d.track === track).flatMap((d, i, list) =>
        d.group === list[i - 1]?.group ? [drillCard(d)] : [h("h3", {}, d.group), drillCard(d)],
      ),
    ),
  );
  mount(
    h("header", { class: "home-header" }, h("h1", {}, "kikimimi"), h("p", { class: "sub" }, "聞き耳 ― コード音感の訓練")),
    earphoneNotice(),
    instrumentPicker(),
    listeningSection(),
    ...tracks,
    h("nav", { class: "home-nav" }, h("button", { class: "secondary", onclick: showStats }, "統計を見る")),
    h("footer", {}, SAMPLE_CREDITS.map((c) => h("p", {}, c))),
  );
}
