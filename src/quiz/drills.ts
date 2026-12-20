// 訓練の種類（ドリル）の定義。
// ドリルは「出題の状況（キー・根音・ボイシング）」を作り、任意の選択肢をその状況で鳴らせる。
// 同じ状況で別の選択肢を鳴らせるので、不正解のときの聴き比べに使える。

import {
  MAJOR_KEYS,
  QUALITIES,
  type QualityId,
  chordTones,
  chordWithTones,
  diatonicQuality,
  romanName,
  scaleNote,
  spellRoot,
} from "../theory/chord";
import { type Note, noteName, pitchClass } from "../theory/note";
import { bassNote, closeVoicing } from "../theory/voicing";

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
  /** 出題の前にカデンツで調性を示すか */
  needsCadence: boolean;
  makeContext(rng: Rng): Context;
  render(choiceId: string, ctx: Context): Rendered;
}

// ---- トラック①：機能和声 ----

const MOVABLE_DO = ["ド", "レ", "ミ", "ファ", "ソ", "ラ", "シ"];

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
  choices: MOVABLE_DO.map((solfa, i) => ({ id: String(i), label: `${i + 1}（${solfa}）` })),
  needsCadence: true,
  makeContext: keyContext,
  render(choiceId, ctx) {
    const degree = Number(choiceId);
    const note = scaleNote(ctx.tonic!, degree);
    return {
      notes: [bassNote(pitchClass(note))],
      title: `${degree + 1}度（${MOVABLE_DO[degree]}）`,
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

// ---- トラック②：響きの色 ----

function qualityDrill(id: string, title: string, description: string, qualities: QualityId[]): Drill {
  return {
    id,
    track: 2,
    title,
    description,
    choices: qualities.map((q) => ({ id: q, label: QUALITIES[q].label })),
    needsCadence: false,
    makeContext(rng) {
      return {
        rootPc: randInt(rng, 12),
        inversion: randInt(rng, 4),
        low: 48 + randInt(rng, 12), // C3〜B3
      };
    },
    render(choiceId, ctx) {
      const quality = choiceId as QualityId;
      const root = spellRoot(ctx.rootPc!, quality);
      const pcs = chordTones(root, quality).map(pitchClass);
      return {
        notes: closeVoicing(pcs, ctx.inversion % pcs.length, ctx.low),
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
  qualityDrill("quality-basic", "メジャーとマイナー", "明るいか暗いか", ["M", "m"]),
  qualityDrill("quality-triad", "三和音 4 種", "M・m・m(♭5)・aug", ["M", "m", "dim", "aug"]),
  qualityDrill("quality-seventh", "7th 系 5 種", "M7・7・m7・m7(♭5)・dim7", ["M7", "7", "m7", "m7b5", "dim7"]),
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

/** 同じトラックの次のドリル（無ければ null） */
export function nextDrill(id: string): Drill | null {
  const i = DRILLS.findIndex((d) => d.id === id);
  const next = DRILLS[i + 1];
  return next && next.track === DRILLS[i].track ? next : null;
}
