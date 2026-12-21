// ピッチクラスの並びを、実際に鳴らす MIDI ノート番号に配置する。

import { mod } from "./note";

/** 一つの発音イベント（at 秒後に notes を dur 秒鳴らす） */
export interface SoundEvent {
  notes: number[];
  at: number;
  dur: number;
}

/** low 以上で最も低い、ピッチクラス pc の MIDI ノート番号 */
export function lowestAtOrAbove(pc: number, low: number): number {
  return low + mod(pc - low, 12);
}

/**
 * 密集配置。pcs（根音から積み上げた順）を inversion 回転回し、
 * 最低音を low 以上の最も低い位置に置いて、上へ順に積む。
 */
export function closeVoicing(pcs: number[], inversion: number, low: number): number[] {
  const n = pcs.length;
  const rotated = pcs.map((_, i) => pcs[(i + inversion) % n]);
  const result: number[] = [];
  let prev = low - 1;
  for (const pc of rotated) {
    const midi = lowestAtOrAbove(pc, prev + 1);
    result.push(midi);
    prev = midi;
  }
  return result;
}

/** 密集配置のうち、最低音が low に最も近い（low 以上の）転回形を選ぶ。続けて鳴らすコードの音域をそろえるのに使う */
export function closestVoicing(pcs: number[], low: number): number[] {
  const voicings = pcs.map((_, inversion) => closeVoicing(pcs, inversion, low));
  return voicings.reduce((best, v) => (v[0] < best[0] ? v : best));
}

/** ベースを置く音域の下端（E2）。ベースはここから 1 オクターブ以内に置く */
export const BASS_LOW = 40;

export function bassNote(pc: number): number {
  return lowestAtOrAbove(pc, BASS_LOW);
}

/**
 * 長調の I–IV–V7–I のカデンツ。調性を耳に入れるために出題の前に鳴らす。
 * 上声は主音からの半音の数で書いた定番の声部進行、ベースは根音。
 */
export function cadence(tonicPc: number): SoundEvent[] {
  const t = lowestAtOrAbove(tonicPc, 57); // 主音を A3〜G♯4 に置く
  const b = bassNote(tonicPc);
  const chords: { upper: number[]; bass: number }[] = [
    { upper: [0, 4, 7], bass: b },
    { upper: [0, 5, 9], bass: b + 5 },
    { upper: [-1, 2, 5, 7], bass: b - 5 },
    { upper: [0, 4, 7], bass: b },
  ];
  const step = 0.8;
  return chords.map((c, i) => ({
    notes: [c.bass, ...c.upper.map((s) => t + s)],
    at: i * step,
    dur: i === chords.length - 1 ? 1.4 : step - 0.05,
  }));
}

/** カデンツが鳴り終わってから出題の音を鳴らすまでの時刻 */
export const AFTER_CADENCE = 4.2;

/** 分散和音（低い音から順に鳴らし、最後まで伸ばす） */
export function arpeggio(notes: number[], gap = 0.35): SoundEvent[] {
  const sorted = [...notes].sort((a, b) => a - b);
  const end = sorted.length * gap + 1.2;
  return sorted.map((m, i) => ({ notes: [m], at: i * gap, dur: end - i * gap }));
}
