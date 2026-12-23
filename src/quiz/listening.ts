// 聞き流し（操作なしで出題と答えを順に流す）の構成。1 問ぶんの時間割を作る。

import { pitchClass } from "../theory/note";
import { AFTER_CADENCE, CHORD_DUR, PROGRESSION_STEP, type SoundEvent, cadence, sequence } from "../theory/voicing";
import type { Choice, Drill } from "./drills";
import type { Question } from "./session";

/** 出題の 1 回目と 2 回目の間 */
const REPEAT_GAP = 0.6;
/** 2 回目の出題が鳴り終わってから、答えを読み上げるまでの考える時間 */
const THINK = 1;

/**
 * 選択肢の読み上げのファイル名（tools/make-voices.py と対応）。
 * 大文字と小文字の違いだけの名前（M9 と m9）が重ならないようにする。
 */
export function voiceFile(choice: Choice): string {
  if (choice.voice) return choice.voice;
  return choice.label
    .replace(/M/g, "maj")
    .replace(/(?<!di)m(?!aj)/g, "min")
    .replace(/♭/g, "b")
    .replace(/♯/g, "s")
    .replace(/(?<=.)\(/g, "-")
    .replace(/\)/g, "");
}

/** 答えを読み上げるファイルの並び。進行の書き取りは「答えは」「フォー」「ファイブ」「なのだ」とつなぐ */
export function voiceFiles(drill: Drill, answer: string[]): string[] {
  const names = answer.map((id) => voiceFile(drill.choices.find((c) => c.id === id)!));
  return drill.length > 1 ? ["prefix", ...names.map((n) => `word-${n}`), "suffix"] : names;
}

export interface ListeningItem {
  /** 和音を鳴らす予定 */
  events: SoundEvent[];
  /** 答えの読み上げを始める時刻 */
  voiceAt: number;
  /** 次の問題までの長さ（秒） */
  duration: number;
}

/** カデンツ → 出題 ×2 → 考える時間 → 答えの読み上げ（voiceDur 秒）→ もう一度出題の音 */
export function listeningItem(drill: Drill, q: Question, voiceDur: number): ListeningItem {
  const { tonic, minor } = q.ctx;
  const chords = q.answer.flatMap((id) => drill.render(id, q.ctx).chords);
  const length = (chords.length - 1) * PROGRESSION_STEP + CHORD_DUR;
  const withCadence = drill.needsCadence && tonic;
  const first = withCadence ? AFTER_CADENCE : 0;
  const second = first + length + REPEAT_GAP;
  const voiceAt = second + length + THINK;
  const again = voiceAt + voiceDur + 0.2;
  return {
    events: [
      ...(withCadence ? cadence(pitchClass(tonic), minor) : []),
      ...sequence(chords, first),
      ...sequence(chords, second),
      ...sequence(chords, again),
    ],
    voiceAt,
    duration: again + length + 1.5,
  };
}
