// 訓練の種類（ドリル）の定義。
// ドリルは「出題の状況（キー・根音・ボイシング）」を作り、任意の選択肢をその状況で鳴らせる。
// 同じ状況で別の選択肢を鳴らせるので、不正解のときの聴き比べに使える。

import {
  MAJOR_KEYS,
  MINOR_KEYS,
  QUALITIES,
  ROMAN,
  type QualityId,
  chordFromRoman,
  chordName,
  chordTones,
  chordWithTones,
  diatonicQuality,
  romanName,
  scaleNote,
  spellRoot,
} from "../theory/chord";
import { type Note, mod, noteName, pitchClass } from "../theory/note";
import { bassNote, closeVoicing, closestVoicing, tensionVoicing } from "../theory/voicing";

export type Rng = () => number;

export function randInt(rng: Rng, n: number): number {
  return Math.floor(rng() * n);
}

/** 出題の状況。同じ状況なら同じ選択肢は同じ音になる */
export interface Context {
  /** キーの主音（トラック①） */
  tonic?: Note;
  /** 短調か（トラック①） */
  minor?: boolean;
  /** 根音のピッチクラス（トラック②） */
  rootPc?: number;
  /** 転回形の番号（構成音の数で割った余りを使う） */
  inversion: number;
  /** 上の和音の最低音の下限（MIDI） */
  low: number;
}

/** ある選択肢を鳴らした結果 */
export interface Rendered {
  /** 鳴らす和音（MIDI）。定番進行のように 1 つの選択肢が複数の和音になることもある。和音の先頭は最低音 */
  chords: number[][];
  /** 答えの見出し（例: "IV"、"m7"） */
  title: string;
  /** 答えの詳細（例: "キー C なら F（F・A・C）"） */
  detail: string;
}

export interface Choice {
  id: string;
  label: string;
  /** ラベルの下に小さく添える説明 */
  note?: string;
  /** 読み上げのファイル名。省くとラベルから作る（listening.ts の voiceFile） */
  voice?: string;
}

export interface Drill {
  id: string;
  track: 1 | 2;
  /** ホーム画面での小見出し */
  group: string;
  title: string;
  description: string;
  choices: Choice[];
  /** 1 問で続けて鳴らすコードの数（進行の書き取りは 2 以上） */
  length: number;
  /** 1 セッションの問題数 */
  questions: number;
  /** 進行の書き取りで、この中からちょうど 1 つを混ぜ、残りはこれ以外から選ぶ */
  exactlyOne?: string[];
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
  group: "キーの中のコード",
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
      chords: [[bassNote(pitchClass(note))]],
      title: ROMAN[degree],
      detail: `キー ${noteName(ctx.tonic!)} なら ${noteName(note)}`,
    };
  },
};

function diatonicDrill(id: string, title: string, description: string, degrees: number[], seventh: boolean): Drill {
  return {
    id,
    track: 1,
    group: "キーの中のコード",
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
        chords: [[bassNote(pcs[0]), ...closeVoicing(pcs, ctx.inversion % pcs.length, ctx.low)]],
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
    group: "進行の書き取り",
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
        chords: [[bassNote(pcs[0]), ...closestVoicing(pcs, ctx.low)]],
        title: romanName(degree, false),
        detail: chordWithTones(root, quality),
      };
    },
  };
}

/** キーの表示名（例: "A"、"F♯m"） */
export function keyName(ctx: Context): string {
  return noteName(ctx.tonic!) + (ctx.minor ? "m" : "");
}

/** 度数表記のコードを、ベースに根音を置いて鳴らす。inversion を省くと、low に最も近い転回形にする */
function voiceRoman(roman: string, ctx: Context, inversion?: number): number[] {
  const { root, quality } = chordFromRoman(ctx.tonic!, roman);
  const pcs = chordTones(root, quality).map(pitchClass);
  const upper =
    inversion === undefined ? closestVoicing(pcs, ctx.low) : closeVoicing(pcs, inversion % pcs.length, ctx.low);
  return [bassNote(pcs[0]), ...upper];
}

/** 度数表記（"♭VI" など）を選択肢にするドリル。length が 2 以上なら進行の書き取り */
function romanDrill(d: {
  id: string;
  group: string;
  title: string;
  description: string;
  romans: string[];
  length?: number;
  minor?: boolean;
  exactlyOne?: string[];
}): Drill {
  const length = d.length ?? 1;
  return {
    id: d.id,
    track: 1,
    group: d.group,
    title: d.title,
    description: d.description,
    choices: d.romans.map((r) => ({ id: r, label: r })),
    length,
    questions: length > 1 ? PROGRESSION_QUESTIONS : QUESTIONS,
    exactlyOne: d.exactlyOne,
    needsCadence: true,
    makeContext(rng) {
      const ctx = keyContext(rng);
      return d.minor ? { ...ctx, tonic: MINOR_KEYS[randInt(rng, MINOR_KEYS.length)], minor: true } : ctx;
    },
    render(roman, ctx) {
      const { root, quality } = chordFromRoman(ctx.tonic!, roman);
      const chord = chordWithTones(root, quality);
      return {
        chords: [voiceRoman(roman, ctx, length > 1 ? undefined : ctx.inversion)],
        title: roman,
        detail: length > 1 ? chord : `キー ${keyName(ctx)} なら ${chord}`,
      };
    },
  };
}

/** 定番進行。長さの違いで当たらないように、どれも 4 つのコードにそろえる */
const PATTERNS: Record<string, { name: string; romans: string[]; memo?: string }> = {
  oudou: { name: "王道進行", romans: ["IV", "V", "IIIm", "VIm"] },
  komuro: { name: "小室進行", romans: ["VIm", "IV", "V", "I"] },
  marusa: { name: "丸サ進行", romans: ["IVM7", "III7", "VIm7", "I7"] },
  poppunk: { name: "ポップパンク進行", romans: ["I", "V", "VIm", "IV"] },
  canon: { name: "カノン進行", romans: ["I", "V", "VIm", "IIIm"], memo: "このあと IV → I → IV → V と続く" },
  doowop: { name: "ドゥーワップ進行", romans: ["I", "VIm", "IV", "V"] },
  twofive: { name: "ツーファイブ", romans: ["IIm7", "V7", "IM7", "VIm7"], memo: "核になるのは最初の IIm7 → V7 → IM7" },
  flat67: { name: "♭VI → ♭VII → I", romans: ["I", "♭VI", "♭VII", "I"], memo: "ゲーム音楽やロックでよく使われる終わり方" },
};

function patternDrill(id: string, title: string, description: string, patterns: string[]): Drill {
  return {
    id,
    track: 1,
    group: "定番進行",
    title,
    description,
    choices: patterns.map((p) => ({ id: p, label: PATTERNS[p].name, note: PATTERNS[p].romans.join(" → "), voice: p })),
    length: 1,
    questions: PROGRESSION_QUESTIONS,
    needsCadence: true,
    makeContext: keyContext,
    render(choiceId, ctx) {
      const { name, romans, memo } = PATTERNS[choiceId];
      const names = romans.map((r) => {
        const { root, quality } = chordFromRoman(ctx.tonic!, r);
        return chordName(root, quality);
      });
      return {
        chords: romans.map((r) => voiceRoman(r, ctx)),
        title: name,
        detail: `${romans.join(" → ")}\nキー ${keyName(ctx)} なら ${names.join(" → ")}${memo ? `\n${memo}` : ""}`,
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
    group: rootBass ? "響きを足したコード" : "基本のコード",
    title,
    description,
    choices: qualities.map((q) => ({
      id: q,
      label: QUALITIES[q].label,
      voice: q === "M" ? "major" : q === "m" ? "minor" : undefined,
    })),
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
        chords: [rootBass ? [bassNote(rootPc), ...upper] : upper],
        title: QUALITIES[quality].label,
        detail: `根音 ${noteName(root)} なら ${chordWithTones(root, quality)}`,
      };
    },
  };
}

function tensionDrill(id: string, title: string, description: string, qualities: QualityId[]): Drill {
  return {
    id,
    track: 2,
    group: "テンション",
    title,
    description,
    choices: qualities.map((q) => ({ id: q, label: QUALITIES[q].label })),
    length: 1,
    questions: QUESTIONS,
    needsCadence: false,
    makeContext(rng) {
      return { rootPc: randInt(rng, 12), inversion: randInt(rng, 3), low: 52 + randInt(rng, 8) }; // E3〜B3
    },
    render(choiceId, ctx) {
      const quality = choiceId as QualityId;
      const root = spellRoot(ctx.rootPc!, quality);
      return {
        chords: [tensionVoicing(chordTones(root, quality).map(pitchClass), ctx.inversion, ctx.low)],
        title: QUALITIES[quality].label,
        detail: `根音 ${noteName(root)} なら ${chordWithTones(root, quality)}`,
      };
    },
  };
}

const OUTSIDE = ["IVm", "♭VI", "♭VII", "II7", "III7", "VI7"];
/** 短調の和音。V は和声的短音階の導音を含むもの。IIm(♭5) は長調の VIIm(♭5) と同じ理由で外す */
const MINOR_CHORDS = ["Im", "♭III", "IVm", "Vm", "V", "♭VI", "♭VII"];

/** トラックごとに、易しい順に並べたドリル */
export const DRILLS: Drill[] = [
  bassDegree,
  diatonicDrill("diatonic-primary", "主要三和音", "I・IV・V の聴き分け", [0, 3, 4], false),
  diatonicDrill("diatonic-triad", "ダイアトニック（三和音）", "7 つの三和音の役割", [0, 1, 2, 3, 4, 5, 6], false),
  diatonicDrill("diatonic-seventh", "ダイアトニック（4 和音）", "7 つの 4 和音の役割", [0, 1, 2, 3, 4, 5, 6], true),
  progressionDrill(2),
  progressionDrill(3),
  progressionDrill(4),
  romanDrill({
    id: "borrowed",
    group: "キーの外のコード",
    title: "借用和音",
    description: "同じ主音の短調から借りたコード（IV は聴き比べ用）",
    romans: ["IV", "IVm", "♭III", "♭VI", "♭VII"],
  }),
  romanDrill({
    id: "secondary-dominant",
    group: "キーの外のコード",
    title: "セカンダリードミナント",
    description: "V7 と、キーの外の音を含む 7th コード",
    romans: ["V7", "I7", "II7", "III7", "VI7"],
  }),
  romanDrill({
    id: "progression-outside",
    group: "キーの外のコード",
    title: "外のコードを含む進行（3 つ）",
    description: "3 つのうち 1 つだけがキーの外のコード",
    romans: ["I", "IIm", "IIIm", "IV", "V", "VIm", ...OUTSIDE],
    length: 3,
    exactlyOne: OUTSIDE,
  }),
  patternDrill("pattern-basic", "定番進行 4 種", "王道・小室・丸サ・ポップパンク", ["oudou", "komuro", "marusa", "poppunk"]),
  patternDrill("pattern-all", "定番進行 8 種", "カノン・ドゥーワップ・ツーファイブ・♭VI → ♭VII → I を追加", Object.keys(PATTERNS)),
  romanDrill({
    id: "minor-primary",
    group: "マイナーキー",
    title: "マイナーの主要三和音",
    description: "Im・IVm・V の聴き分け",
    romans: ["Im", "IVm", "V"],
    minor: true,
  }),
  romanDrill({
    id: "minor-triad",
    group: "マイナーキー",
    title: "マイナーキーの三和音",
    description: "Im から数えた 7 つの三和音",
    romans: MINOR_CHORDS,
    minor: true,
  }),
  romanDrill({
    id: "minor-progression",
    group: "マイナーキー",
    title: "マイナーの進行（3 つ）",
    description: "続けて鳴る 3 つのコードを順に当てる",
    romans: MINOR_CHORDS,
    length: 3,
    minor: true,
  }),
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
  tensionDrill("tension-ninth", "9th 系 3 種", "M9・m9・9", ["M9", "m9", "9"]),
  tensionDrill("tension-all", "テンション 7 種", "M7(♯11)・m11・7(♭9)・7(♯9) を追加", [
    "M9", "m9", "9", "M7s11", "m11", "7b9", "7s9",
  ]),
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
