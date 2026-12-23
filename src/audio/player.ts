// 音の再生（Tone.js のサンプラー）。
// 同梱のサンプルを短 3 度おきに読み込み、間は音程をずらして埋める。

import * as Tone from "tone";
import type { SoundEvent } from "../theory/voicing";

export type InstrumentId = "piano" | "guitar";

interface Instrument {
  label: string;
  /** サンプルの場所（public/samples/ の下） */
  dir: string;
  /** 音名 → ファイル名 */
  files: Record<string, string>;
  /** 音量の補正（dB） */
  volume: number;
}

/** A1〜C7 の短 3 度おき（C・D♯・F♯・A） */
function pianoFiles(): Record<string, string> {
  const files: Record<string, string> = { A1: "A1.mp3" };
  for (let oct = 2; oct <= 6; oct++) {
    files[`C${oct}`] = `C${oct}.mp3`;
    files[`D#${oct}`] = `Ds${oct}.mp3`;
    files[`F#${oct}`] = `Fs${oct}.mp3`;
    files[`A${oct}`] = `A${oct}.mp3`;
  }
  files.C7 = "C7.mp3";
  return files;
}

/** D♭2〜D♭6 の短 3 度おき（D♭・E・G・B♭） */
function guitarFiles(): Record<string, string> {
  const files: Record<string, string> = {};
  for (let oct = 2; oct <= 5; oct++) {
    for (const name of ["Db", "E", "G", "Bb"]) files[`${name}${oct}`] = `${name}${oct}.mp3`;
  }
  files.Db6 = "Db6.mp3";
  return files;
}

export const INSTRUMENTS: Record<InstrumentId, Instrument> = {
  piano: { label: "ピアノ", dir: "salamander", files: pianoFiles(), volume: 0 },
  // 中音域がピアノより 5〜10dB 小さいので持ち上げる
  guitar: { label: "エレキギター", dir: "electric-guitar-clean", files: guitarFiles(), volume: 6 },
};

type Buffers = Record<string, Tone.ToneAudioBuffer>;

/** いま鳴らす音色のサンプラー */
let sampler: Tone.Sampler | null = null;
const samplers = new Map<InstrumentId, Tone.Sampler>();
const loaded = new Map<InstrumentId, Promise<Buffers>>();

async function fetchBuffers(id: InstrumentId, onProgress?: (done: number, total: number) => void): Promise<Buffers> {
  const { dir, files } = INSTRUMENTS[id];
  const entries = Object.entries(files);
  let done = 0;
  onProgress?.(0, entries.length);
  const buffers = await Promise.all(
    entries.map(async ([note, file]) => {
      const buf = await new Tone.ToneAudioBuffer().load(`${import.meta.env.BASE_URL}samples/${dir}/${file}`);
      onProgress?.(++done, entries.length);
      return [note, buf] as const;
    }),
  );
  return Object.fromEntries(buffers);
}

/** 音色のサンプルを読み込む（2 回目からは読み込み済みのものを返す） */
export function loadInstrument(id: InstrumentId, onProgress?: (done: number, total: number) => void): Promise<Buffers> {
  let loading = loaded.get(id);
  if (!loading) {
    loading = fetchBuffers(id, onProgress);
    loaded.set(id, loading);
    loading.catch(() => loaded.delete(id)); // 次のタップでやり直せるようにする
  }
  return loading;
}

/** いまの Tone.js のコンテキストで鳴るサンプラーを作る */
export function createSampler(id: InstrumentId, buffers: Buffers): Tone.Sampler {
  return new Tone.Sampler({ urls: buffers, release: 1.2, volume: INSTRUMENTS[id].volume }).toDestination();
}

/**
 * 指定した音色を鳴らせる状態にする。ブラウザの制約で、利用者の操作（タップ）の中から呼ぶ必要がある。
 * onProgress には読み込み済みのサンプル数と全体の数を渡す。
 */
export async function prepareAudio(
  id: InstrumentId,
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  // AudioContext の再開は、サンプルの読み込みと並行して待つ
  const started = Tone.start();
  const buffers = await loadInstrument(id, onProgress);
  await started;
  sampler = samplers.get(id) ?? createSampler(id, buffers);
  samplers.set(id, sampler);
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
