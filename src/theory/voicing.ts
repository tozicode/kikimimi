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

/**
 * テンションコードの配置。ベースに根音、中ほどに 3・5・7 度の密集配置、その上にテンションを積む。
 * テンションが 3 度や 5 度のすぐ下に来て濁るのを防ぐ。pcs は根音・3 度・5 度・7 度・テンションの順。
 */
export function tensionVoicing(pcs: number[], inversion: number, low: number): number[] {
  const [root, ...rest] = pcs;
  const notes = closeVoicing(rest.slice(0, 3), inversion % 3, low);
  for (const pc of rest.slice(3)) notes.push(lowestAtOrAbove(pc, notes[notes.length - 1] + 1));
  return [bassNote(root), ...notes];
}

/** ベースを置く音域の下端（E2）。ベースはここから 1 オクターブ以内に置く */
export const BASS_LOW = 40;

export function bassNote(pc: number): number {
  return lowestAtOrAbove(pc, BASS_LOW);
}

/**
 * I–IV–V7–I（短調では Im–IVm–V7–Im）のカデンツ。調性を耳に入れるために出題の前に鳴らす。
 * 上声は主音からの半音の数で書いた定番の声部進行、ベースは根音。
 */
export function cadence(tonicPc: number, minor = false): SoundEvent[] {
  const t = lowestAtOrAbove(tonicPc, 57); // 主音を A3〜G♯4 に置く
  const b = bassNote(tonicPc);
  const third = minor ? 3 : 4;
  const sixth = minor ? 8 : 9;
  const chords: { upper: number[]; bass: number }[] = [
    { upper: [0, third, 7], bass: b },
    { upper: [0, 5, sixth], bass: b + 5 },
    { upper: [-1, 2, 5, 7], bass: b - 5 },
    { upper: [0, third, 7], bass: b },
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

/** 和音を伸ばす長さ */
export const CHORD_DUR = 2.2;
/** 続けて鳴らすコードの間隔 */
export const PROGRESSION_STEP = 1.2;

/** 和音の並びを at 秒後から順に鳴らす。最後の和音は lastDur 秒伸ばす */
export function sequence(chords: number[][], at = 0, lastDur = CHORD_DUR): SoundEvent[] {
  return chords.map((notes, i) => ({
    notes,
    at: at + i * PROGRESSION_STEP,
    dur: i === chords.length - 1 ? lastDur : PROGRESSION_STEP - 0.05,
  }));
}

/** 分散和音（低い音から順に鳴らし、最後まで伸ばす） */
export function arpeggio(notes: number[], gap = 0.35): SoundEvent[] {
  const sorted = [...notes].sort((a, b) => a - b);
  const end = sorted.length * gap + 1.2;
  return sorted.map((m, i) => ({ notes: [m], at: i * gap, dur: end - i * gap }));
}
