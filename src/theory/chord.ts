// コードの種類・構成音・ダイアトニックコードの定義。

import { type Note, noteName, parseNote, spellingsOf, transpose } from "./note";

export type QualityId =
  | "M" | "m" | "dim" | "aug"
  | "M7" | "7" | "m7" | "m7b5" | "dim7"
  | "sus4" | "sus2" | "add9" | "madd9" | "6" | "m6"
  | "M9" | "m9" | "9" | "M7s11" | "m11" | "7b9" | "7s9";

interface QualityDef {
  /** コード名の末尾（例: "m7(♭5)"） */
  suffix: string;
  /** 選択肢などに出す名前 */
  label: string;
  /** 根音からの音程。[文字名の差, 半音の数] */
  intervals: [number, number][];
}

const R: [number, number] = [0, 0];
const M3: [number, number] = [2, 4];
const m3: [number, number] = [2, 3];
const P4: [number, number] = [3, 5];
const P5: [number, number] = [4, 7];
const d5: [number, number] = [4, 6];
const A5: [number, number] = [4, 8];
const M7: [number, number] = [6, 11];
const m7: [number, number] = [6, 10];
const d7: [number, number] = [6, 9];
const M6: [number, number] = [5, 9];
/** 長 2 度。add9 の 9th もオクターブを持たない音名としては同じ */
const M2: [number, number] = [1, 2];
const m2: [number, number] = [1, 1];
const A2: [number, number] = [1, 3];
const A4: [number, number] = [3, 6];

// 日本の慣習では "dim" が dim7 を指すことが多いので、減三和音は m(♭5) と書く
export const QUALITIES: Record<QualityId, QualityDef> = {
  M: { suffix: "", label: "メジャー", intervals: [R, M3, P5] },
  m: { suffix: "m", label: "マイナー", intervals: [R, m3, P5] },
  dim: { suffix: "m(♭5)", label: "m(♭5)", intervals: [R, m3, d5] },
  aug: { suffix: "aug", label: "aug", intervals: [R, M3, A5] },
  M7: { suffix: "M7", label: "M7", intervals: [R, M3, P5, M7] },
  "7": { suffix: "7", label: "7", intervals: [R, M3, P5, m7] },
  m7: { suffix: "m7", label: "m7", intervals: [R, m3, P5, m7] },
  m7b5: { suffix: "m7(♭5)", label: "m7(♭5)", intervals: [R, m3, d5, m7] },
  dim7: { suffix: "dim7", label: "dim7", intervals: [R, m3, d5, d7] },
  sus4: { suffix: "sus4", label: "sus4", intervals: [R, P4, P5] },
  sus2: { suffix: "sus2", label: "sus2", intervals: [R, M2, P5] },
  add9: { suffix: "add9", label: "add9", intervals: [R, M3, P5, M2] },
  madd9: { suffix: "m(add9)", label: "m(add9)", intervals: [R, m3, P5, M2] },
  "6": { suffix: "6", label: "6", intervals: [R, M3, P5, M6] },
  m6: { suffix: "m6", label: "m6", intervals: [R, m3, P5, M6] },
  // テンションコードは、根音・3 度・5 度・7 度・テンションの順に並べる（tensionVoicing がこの順を前提にする）
  M9: { suffix: "M9", label: "M9", intervals: [R, M3, P5, M7, M2] },
  m9: { suffix: "m9", label: "m9", intervals: [R, m3, P5, m7, M2] },
  "9": { suffix: "9", label: "9", intervals: [R, M3, P5, m7, M2] },
  M7s11: { suffix: "M7(♯11)", label: "M7(♯11)", intervals: [R, M3, P5, M7, A4] },
  m11: { suffix: "m11", label: "m11", intervals: [R, m3, P5, m7, M2, P4] },
  "7b9": { suffix: "7(♭9)", label: "7(♭9)", intervals: [R, M3, P5, m7, m2] },
  "7s9": { suffix: "7(♯9)", label: "7(♯9)", intervals: [R, M3, P5, m7, A2] },
};

/** コードの構成音（根音から積み上げた順） */
export function chordTones(root: Note, quality: QualityId): Note[] {
  return QUALITIES[quality].intervals.map(([steps, semis]) => transpose(root, steps, semis));
}

export function chordName(root: Note, quality: QualityId): string {
  return noteName(root) + QUALITIES[quality].suffix;
}

/** 「F（F・A・C）」の形 */
export function chordWithTones(root: Note, quality: QualityId): string {
  return `${chordName(root, quality)}（${chordTones(root, quality).map(noteName).join("・")}）`;
}

/**
 * 根音のピッチクラスとコードの種類から、読みやすい綴りの根音を選ぶ。
 * 構成音の変化記号が少ない綴りを優先する（例: ピッチクラス 1 の dim7 は D♭ ではなく C♯）。
 */
export function spellRoot(pc: number, quality: QualityId): Note {
  const score = (root: Note) => {
    const tones = chordTones(root, quality);
    const maxAcc = Math.max(...tones.map((t) => Math.abs(t.acc)));
    const totalAcc = tones.reduce((s, t) => s + Math.abs(t.acc), 0);
    return maxAcc * 100 + totalAcc;
  };
  let best: Note | null = null;
  for (const cand of spellingsOf(pc)) {
    if (best === null || score(cand) < score(best)) best = cand;
  }
  return best!;
}

// ---- 長調のダイアトニック ----

/** 出題に使う長調の主音（調号が 6 個以内になる綴り） */
export const MAJOR_KEYS: Note[] = ["C", "G", "D", "A", "E", "B", "F#", "Db", "Ab", "Eb", "Bb", "F"].map(parseNote);

const MAJOR_SCALE_SEMIS = [0, 2, 4, 5, 7, 9, 11];

/** 長調の degree 度（0 始まり）の音 */
export function scaleNote(tonic: Note, degree: number): Note {
  return transpose(tonic, degree, MAJOR_SCALE_SEMIS[degree]);
}

/** 度数のローマ数字（0 始まり） */
export const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
const DIATONIC_TRIADS: QualityId[] = ["M", "m", "m", "M", "M", "m", "dim"];
const DIATONIC_SEVENTHS: QualityId[] = ["M7", "m7", "m7", "M7", "7", "m7", "m7b5"];

export function diatonicQuality(degree: number, seventh: boolean): QualityId {
  return (seventh ? DIATONIC_SEVENTHS : DIATONIC_TRIADS)[degree];
}

/** 度数表記（例: "IIm7"、"VIIm(♭5)"） */
export function romanName(degree: number, seventh: boolean): string {
  return ROMAN[degree] + QUALITIES[diatonicQuality(degree, seventh)].suffix;
}

// ---- 度数表記からコードを作る（キーの外のコードやマイナーキーも扱う） ----

/** 出題に使う短調の主音（調号が 6 個以内になる綴り） */
export const MINOR_KEYS: Note[] = ["A", "E", "B", "F#", "C#", "G#", "D#", "Bb", "F", "C", "G", "D"].map(parseNote);

/**
 * 度数表記（例: "♭VI"、"III7"、"IVm"）を、そのキーでの根音と種類にする。
 * 度数は主音から数えた長音階の度数。短調でも同じ主音の長音階を基準にする（短調の 6 度の和音は ♭VI）。
 */
export function chordFromRoman(tonic: Note, roman: string): { root: Note; quality: QualityId } {
  const m = /^(♭?)(VII|VI|V|IV|III|II|I)(.*)$/.exec(roman);
  const quality = (Object.keys(QUALITIES) as QualityId[]).find((q) => QUALITIES[q].suffix === m?.[3]);
  if (!m || !quality) throw new Error(`度数表記として読めません: ${roman}`);
  const degree = ROMAN.indexOf(m[2]);
  return { root: transpose(tonic, degree, MAJOR_SCALE_SEMIS[degree] - m[1].length), quality };
}
