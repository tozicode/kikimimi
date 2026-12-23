// 聞き流し（操作なしで出題と答えを順に流す）の構成。1 問ぶんの時間割を作る。

import { pitchClass } from "../theory/note";
import { AFTER_CADENCE, type SoundEvent, cadence } from "../theory/voicing";
import type { Drill } from "./drills";
import type { Question } from "./session";

const CHORD_DUR = 2.2;
/** 出題の和音を繰り返す間隔 */
const REPEAT_STEP = 2.8;
/** 2 回目の出題が鳴り終わってから、答えを読み上げるまでの考える時間 */
const THINK = 1;

/** 答えの見出しから、読み上げのファイル名を作る。大文字と小文字の違いだけの名前（M9 と m9）が重ならないようにする */
export function voiceFile(title: string): string {
  return title
    .replace(/M/g, "maj")
    .replace(/m(?!aj)/g, "min")
    .replace(/♭/g, "b")
    .replace(/♯/g, "s")
    .replace(/\(/g, "-")
    .replace(/\)/g, "");
}

export interface ListeningItem {
  /** 和音を鳴らす予定 */
  events: SoundEvent[];
  /** 答えの読み上げを始める時刻 */
  voiceAt: number;
  /** 次の問題までの長さ（秒） */
  duration: number;
}

/** カデンツ → 出題 ×2 → 考える時間 → 答えの読み上げ（voiceDur 秒）→ もう一度和音 */
export function listeningItem(drill: Drill, q: Question, voiceDur: number): ListeningItem {
  const { tonic, minor } = q.ctx;
  const [notes] = drill.render(q.answer[0], q.ctx).chords;
  const withCadence = drill.needsCadence && tonic;
  const first = withCadence ? AFTER_CADENCE : 0;
  const voiceAt = first + REPEAT_STEP + CHORD_DUR + THINK;
  const again = voiceAt + voiceDur + 0.2;
  return {
    events: [
      ...(withCadence ? cadence(pitchClass(tonic), minor) : []),
      { notes, at: first, dur: CHORD_DUR },
      { notes, at: first + REPEAT_STEP, dur: CHORD_DUR },
      { notes, at: again, dur: CHORD_DUR },
    ],
    voiceAt,
    duration: again + CHORD_DUR + 1.5,
  };
}
