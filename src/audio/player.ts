// 音の再生（Tone.js のサンプラー）。
// ピアノは同梱の Salamander Grand Piano（CC-BY 3.0）を短 3 度おきに読み込み、間は音程をずらして埋める。

import * as Tone from "tone";
import type { SoundEvent } from "../theory/voicing";

/** 同梱しているサンプルの場所（public/samples/salamander/） */
export const SAMPLE_BASE_URL = `${import.meta.env.BASE_URL}samples/salamander/`;

/** A1〜C7 の短 3 度おき（C・D♯・F♯・A）のサンプル */
function sampleUrls(): Record<string, string> {
  const urls: Record<string, string> = { A1: "A1.mp3" };
  for (let oct = 2; oct <= 6; oct++) {
    urls[`C${oct}`] = `C${oct}.mp3`;
    urls[`D#${oct}`] = `Ds${oct}.mp3`;
    urls[`F#${oct}`] = `Fs${oct}.mp3`;
    urls[`A${oct}`] = `A${oct}.mp3`;
  }
  urls.C7 = "C7.mp3";
  return urls;
}

let sampler: Tone.Sampler | null = null;
let loading: Promise<void> | null = null;

/**
 * 音を鳴らせる状態にする。ブラウザの制約で、利用者の操作（タップ）の中から呼ぶ必要がある。
 * onProgress には読み込み済みのサンプル数と全体の数を渡す。
 */
export function prepareAudio(onProgress?: (done: number, total: number) => void): Promise<void> {
  if (!loading) {
    loading = (async () => {
      // AudioContext の再開は、サンプルの読み込みと並行して待つ
      const started = Tone.start();
      const entries = Object.entries(sampleUrls());
      let done = 0;
      onProgress?.(0, entries.length);
      const buffers = await Promise.all(
        entries.map(async ([note, file]) => {
          const buf = await new Tone.ToneAudioBuffer().load(SAMPLE_BASE_URL + file);
          onProgress?.(++done, entries.length);
          return [note, buf] as const;
        }),
      );
      await started;
      sampler = new Tone.Sampler({ urls: Object.fromEntries(buffers), release: 1.2 }).toDestination();
    })().catch((e) => {
      loading = null; // 次のタップでやり直せるようにする
      throw e;
    });
  }
  return loading;
}

let endTimer: number | undefined;
let finishCurrent: (() => void) | null = null;

/** 鳴っている音と予約した音を止める */
export function stopAll(): void {
  const transport = Tone.getTransport();
  transport.stop();
  transport.cancel();
  sampler?.releaseAll();
  window.clearTimeout(endTimer);
  finishCurrent?.();
  finishCurrent = null;
}

/** イベントの並びを鳴らす。鳴り終わる（か止められる）と解決する */
export function playEvents(events: SoundEvent[]): Promise<void> {
  stopAll();
  if (!sampler) return Promise.resolve();
  const s = sampler;
  const transport = Tone.getTransport();
  for (const e of events) {
    const names = e.notes.map((m) => Tone.Frequency(m, "midi").toNote());
    transport.schedule((time) => s.triggerAttackRelease(names, e.dur, time), e.at);
  }
  transport.start("+0.05");
  const end = Math.max(...events.map((e) => e.at + e.dur));
  return new Promise((resolve) => {
    finishCurrent = resolve;
    endTimer = window.setTimeout(() => {
      finishCurrent = null;
      resolve();
    }, end * 1000);
  });
}
