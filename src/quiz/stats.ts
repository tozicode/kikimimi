// 回答の記録と集計。記録は端末の localStorage に置く（集計は純粋関数）。

import type { Rng } from "./drills";

/** 1 問ぶんの回答 */
export interface AnswerRecord {
  /** ドリルの id */
  d: string;
  /** 正解の選択肢 */
  a: string;
  /** 答えた選択肢 */
  g: string;
  /** 回答した時刻（ミリ秒） */
  t: number;
}

export interface Tally {
  correct: number;
  total: number;
}

function ofDrill(history: AnswerRecord[], drillId: string): AnswerRecord[] {
  return history.filter((r) => r.d === drillId);
}

/** 直近 n 問の正答数 */
export function recentTally(history: AnswerRecord[], drillId: string, n = 20): Tally {
  const recent = ofDrill(history, drillId).slice(-n);
  return { correct: recent.filter((r) => r.a === r.g).length, total: recent.length };
}

/** 次のドリルをすすめる基準：直近 20 問すべて回答済みで正答率 85% 以上 */
export const SUGGEST_COUNT = 20;
export const SUGGEST_RATE = 0.85;

export function isMastered(history: AnswerRecord[], drillId: string): boolean {
  const t = recentTally(history, drillId, SUGGEST_COUNT);
  return t.total >= SUGGEST_COUNT && t.correct / t.total >= SUGGEST_RATE;
}

/** 正解の選択肢ごとの正答数 */
export function tallyByAnswer(history: AnswerRecord[], drillId: string): Map<string, Tally> {
  const map = new Map<string, Tally>();
  for (const r of ofDrill(history, drillId)) {
    const t = map.get(r.a) ?? { correct: 0, total: 0 };
    t.total++;
    if (r.a === r.g) t.correct++;
    map.set(r.a, t);
  }
  return map;
}

export interface Confusion {
  answer: string;
  given: string;
  count: number;
}

/** 「正解 answer を given と答えた」回数の多い順 */
export function confusions(history: AnswerRecord[], drillId: string): Confusion[] {
  const map = new Map<string, Confusion>();
  for (const r of ofDrill(history, drillId)) {
    if (r.a === r.g) continue;
    const key = `${r.a}\u0000${r.g}`;
    const c = map.get(key) ?? { answer: r.a, given: r.g, count: 0 };
    c.count++;
    map.set(key, c);
  }
  return [...map.values()].sort((x, y) => y.count - x.count);
}

// ---- 出題の重み付け ----

/** 苦手を判定するときに見る直近の回答数 */
const WEAK_WINDOW = 30;
/** 1 回の間違いで増える重み（間違いは 3 回分までしか数えない） */
const WEAK_BONUS = 2;
const WEAK_CAP = 3;

/** 選択肢ごとの出題の重み。最近間違えた選択肢ほど重くする */
export function choiceWeights(history: AnswerRecord[], drillId: string, choiceIds: string[]): number[] {
  const recent = ofDrill(history, drillId).slice(-WEAK_WINDOW);
  return choiceIds.map((id) => {
    const misses = recent.filter((r) => r.a === id && r.g !== id).length;
    return 1 + WEAK_BONUS * Math.min(misses, WEAK_CAP);
  });
}

/** 重みに従って 1 つ選ぶ */
export function weightedPick<T>(items: T[], weights: number[], rng: Rng): T {
  const sum = weights.reduce((s, w) => s + w, 0);
  let x = rng() * sum;
  for (let i = 0; i < items.length; i++) {
    x -= weights[i];
    if (x < 0) return items[i];
  }
  return items[items.length - 1];
}

// ---- 保存 ----

const STORAGE_KEY = "kikimimi.history";
/** 記録を保存する上限（古いものから捨てる） */
const MAX_RECORDS = 10000;

export function loadHistory(): AnswerRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AnswerRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveHistory(history: AnswerRecord[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-MAX_RECORDS)));
}
