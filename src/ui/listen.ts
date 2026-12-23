// 聞き流しの画面。音声を準備してから、標準の再生操作で鳴らす。

import { buildListening } from "../audio/listening";
import { stopAll } from "../audio/player";
import type { Drill } from "../quiz/drills";
import { h, mount } from "./dom";
import { showHome } from "./home";
import { getHistory, getInstrument } from "./store";

const MINUTES = 10;

export async function startListening(drill: Drill): Promise<void> {
  stopAll();
  const abort = new AbortController();
  const message = h("p", {}, "音声を準備しています…");
  const cancel = () => {
    abort.abort();
    showHome();
  };
  mount(h("div", { class: "center" }, message, h("button", { class: "secondary", onclick: cancel }, "やめる")));

  try {
    const wav = await buildListening(
      drill,
      getInstrument(),
      getHistory(),
      MINUTES,
      (rate) => (message.textContent = `音声を準備しています…（${Math.round(rate * 100)}%）`),
      abort.signal,
    );
    showPlayer(drill, wav);
  } catch (e) {
    if (abort.signal.aborted) return;
    console.error(e);
    mount(
      h(
        "div",
        { class: "center" },
        h("p", {}, "音声を準備できませんでした。通信状況を確認してください。"),
        h("button", { onclick: () => void startListening(drill) }, "もう一度試す"),
        h("button", { class: "secondary", onclick: showHome }, "ホームへ"),
      ),
    );
  }
}

function showPlayer(drill: Drill, wav: Blob): void {
  const url = URL.createObjectURL(wav);
  const audio = h("audio", { controls: true, src: url }) as HTMLAudioElement;
  // ロック画面に出す題名
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: drill.title, artist: "kikimimi 聞き流し" });
  }
  const leave = (next: () => void) => () => {
    audio.pause();
    URL.revokeObjectURL(url);
    next();
  };
  mount(
    h(
      "header",
      { class: "quiz-header" },
      h("button", { class: "small secondary", onclick: leave(showHome) }, "やめる"),
      h("span", { class: "quiz-title" }, `聞き流し：${drill.title}`),
    ),
    h(
      "div",
      { class: "listen" },
      h("p", {}, "再生を始めたら、画面を消してもかまいません。"),
      audio,
      h("button", { class: "secondary", onclick: leave(() => void startListening(drill)) }, "別の問題で作り直す"),
    ),
  );
}
