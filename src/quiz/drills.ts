// 訓練の種類（ドリル）の定義。
// ドリルは「出題の状況（キー・根音・ボイシング）」を作り、任意の選択肢をその状況で鳴らせる。
// 同じ状況で別の選択肢を鳴らせるので、不正解のときの聴き比べに使える。

import {
  MAJOR_KEYS,
  QUALITIES,
  ROMAN,
  type QualityId,
  chordTones,
  chordWithTones,
  diatonicQuality,
  romanName,
  scaleNote,
  spellRoot,
} from "../theory/chord";
import { type Note, mod, noteName, pitchClass } from "../theory/note";
import { bassNote, closeVoicing, closestVoicing } from "../theory/voicing";

export type Rng = () => number;

export function randInt(rng: Rng, n: number): number {
  return Math.floor(rng() * n);
}

/** 出題の状況。同じ状況なら同じ選択肢は同じ音になる */
export interface Context {
  /** 長調の主音（トラック①） */
  tonic?: Note;
  /** 根音のピッチクラス（トラック②） */
  rootPc?: number;
  /** 転回形の番号（構成音の数で割った余りを使う） */
  inversion: number;
  /** 上の和音の最低音の下限（MIDI） */
  low: number;
}

/** ある選択肢を鳴らした結果 */
export interface Rendered {
  notes: number[];
  /** 答えの見出し（例: "IV"、"m7"） */
  title: string;
  /** 答えの詳細（例: "キー C なら F（F・A・C）"） */
  detail: string;
}

export interface Choice {
  id: string;
  label: string;
}

export interface Drill {
  id: string;
  track: 1 | 2;
  title: string;
  description: string;
  choices: Choice[];
  /** 1 問で続けて鳴らすコードの数（進行の書き取りは 2 以上） */
  length: number;
  /** 1 セッションの問題数 */
  questions: number;
  /** 出題の前にカデンツで調性を示すか */
  needsCadence: boolean;
  makeContext(rng: Rng): Context;
  render(choiceId: string, ctx: Context): Rendered;
}

/** 1 セッションの問題数（コードを 1 つずつ当てるドリル） */
const QUESTIONS = 20;
/** 1 セッションの問題数（進行の書き取り。1 問が長いので減らす） */
const PROGRESSION_QUESTIONS = 10;

// ---- トラック①：機能和声 ----

function keyContext(rng: Rng): Context {
  return {
    tonic: MAJOR_KEYS[randInt(rng, MAJOR_KEYS.length)],
    inversion: randInt(rng, 4),
    low: 55 + randInt(rng, 8), // G3〜D4
  };
}

const bassDegree: Drill = {
  id: "bass-degree",
  track: 1,
  title: "ベースの度数",
  description: "キーの中でベース音が何度か",
  choices: ROMAN.map((roman, i) => ({ id: String(i), label: roman })),
  length: 1,
  questions: QUESTIONS,
  needsCadence: true,
  makeContext: keyContext,
  render(choiceId, ctx) {
    const degree = Number(choiceId);
    const note = scaleNote(ctx.tonic!, degree);
    return {
      notes: [bassNote(pitchClass(note))],
      title: ROMAN[degree],
      detail: `キー ${noteName(ctx.tonic!)} なら ${noteName(note)}`,
    };
  },
};

function diatonicDrill(id: string, title: string, description: string, degrees: number[], seventh: boolean): Drill {
  return {
    id,
    track: 1,
    title,
    description,
    choices: degrees.map((d) => ({ id: String(d), label: romanName(d, seventh) })),
    length: 1,
    questions: QUESTIONS,
    needsCadence: true,
    makeContext: keyContext,
    render(choiceId, ctx) {
      const degree = Number(choiceId);
      const root = scaleNote(ctx.tonic!, degree);
      const quality = diatonicQuality(degree, seventh);
      const pcs = chordTones(root, quality).map(pitchClass);
      return {
        notes: [bassNote(pcs[0]), ...closeVoicing(pcs, ctx.inversion % pcs.length, ctx.low)],
        title: romanName(degree, seventh),
        detail: `キー ${noteName(ctx.tonic!)} なら ${chordWithTones(root, quality)}`,
      };
    },
  };
}

/**
 * 進行の書き取り。render は進行の中の 1 つのコードを鳴らす。
 * ボイシングは前後のコードによらず状況だけで決まるので、聴き比べでは違うコードのところだけ音が変わる。
 */
function progressionDrill(length: number): Drill {
  return {
    id: `progression-${length}`,
    track: 1,
    title: `進行の書き取り（${length} つ）`,
    description: `続けて鳴る ${length} つのコードを順に当てる`,
    // VIIm(♭5) は実際の進行にほとんど出てこないので外す
    choices: [0, 1, 2, 3, 4, 5].map((d) => ({ id: String(d), label: romanName(d, false) })),
    length,
    questions: PROGRESSION_QUESTIONS,
    needsCadence: true,
    makeContext: keyContext,
    render(choiceId, ctx) {
      const degree = Number(choiceId);
      const root = scaleNote(ctx.tonic!, degree);
      const quality = diatonicQuality(degree, false);
      const pcs = chordTones(root, quality).map(pitchClass);
      return {
        notes: [bassNote(pcs[0]), ...closestVoicing(pcs, ctx.low)],
        title: romanName(degree, false),
        detail: chordWithTones(root, quality),
      };
    },
  };
}

// ---- トラック②：響きの色 ----

/**
 * rootBass なら根音をベースに置く。sus2 と sus4、6 と m7 のように、
 * 転回すると別のコードと同じ構成音になる種類は、ベースが根音でないと答えが決まらないため。
 */
function qualityDrill(
  id: string,
  title: string,
  description: string,
  qualities: QualityId[],
  rootBass = false,
): Drill {
  return {
    id,
    track: 2,
    title,
    description,
    choices: qualities.map((q) => ({ id: q, label: QUALITIES[q].label })),
    length: 1,
    questions: QUESTIONS,
    needsCadence: false,
    makeContext(rng) {
      return {
        rootPc: randInt(rng, 12),
        inversion: randInt(rng, 4),
        low: (rootBass ? 55 : 48) + randInt(rng, rootBass ? 8 : 12), // G3〜D4、または C3〜B3
      };
    },
    render(choiceId, ctx) {
      const quality = choiceId as QualityId;
      const root = spellRoot(ctx.rootPc!, quality);
      const rootPc = pitchClass(root);
      // 9th も 1 オクターブの中に収まるように、根音からの高さの順に並べる
      const pcs = chordTones(root, quality)
        .map(pitchClass)
        .sort((a, b) => mod(a - rootPc, 12) - mod(b - rootPc, 12));
      const upper = closeVoicing(pcs, ctx.inversion % pcs.length, ctx.low);
      return {
        notes: rootBass ? [bassNote(rootPc), ...upper] : upper,
        title: QUALITIES[quality].label,
        detail: `根音 ${noteName(root)} なら ${chordWithTones(root, quality)}`,
      };
    },
  };
}

/** トラックごとに、易しい順に並べたドリル */
export const DRILLS: Drill[] = [
  bassDegree,
  diatonicDrill("diatonic-primary", "主要三和音", "I・IV・V の聴き分け", [0, 3, 4], false),
  diatonicDrill("diatonic-triad", "ダイアトニック（三和音）", "7 つの三和音の役割", [0, 1, 2, 3, 4, 5, 6], false),
  diatonicDrill("diatonic-seventh", "ダイアトニック（4 和音）", "7 つの 4 和音の役割", [0, 1, 2, 3, 4, 5, 6], true),
  progressionDrill(2),
  progressionDrill(3),
  progressionDrill(4),
  qualityDrill("quality-basic", "メジャーとマイナー", "明るいか暗いか", ["M", "m"]),
  qualityDrill("quality-triad", "三和音 4 種", "M・m・m(♭5)・aug", ["M", "m", "dim", "aug"]),
  qualityDrill("quality-seventh", "7th 系 5 種", "M7・7・m7・m7(♭5)・dim7", ["M7", "7", "m7", "m7b5", "dim7"]),
  qualityDrill("quality-sus", "sus と add9", "sus4・sus2・add9（ベースは根音）", ["sus4", "sus2", "add9"], true),
  qualityDrill(
    "quality-added",
    "sus・add9・6 の 6 種",
    "sus4・sus2・add9・m(add9)・6・m6（ベースは根音）",
    ["sus4", "sus2", "add9", "madd9", "6", "m6"],
    true,
  ),
];

export const TRACK_NAMES: Record<1 | 2, string> = {
  1: "① 機能和声",
  2: "② 響きの色",
};

export function findDrill(id: string): Drill {
  const d = DRILLS.find((d) => d.id === id);
  if (!d) throw new Error(`ドリルが見つかりません: ${id}`);
  return d;
}

/** 1 セッションで答えるコードの数。「身に付いた」はこの数の直近の回答で判定する */
export function chordsPerSession(drill: Drill): number {
  return drill.questions * drill.length;
}

/** 同じトラックの次のドリル（無ければ null） */
export function nextDrill(id: string): Drill | null {
  const i = DRILLS.findIndex((d) => d.id === id);
  const next = DRILLS[i + 1];
  return next && next.track === DRILLS[i].track ? next : null;
}
