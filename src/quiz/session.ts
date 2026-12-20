// 1 セッション（20 問）の進行。

import type { Context, Drill, Rng } from "./drills";
import { type AnswerRecord, choiceWeights, weightedPick } from "./stats";

export const QUESTIONS_PER_SESSION = 20;

export interface Question {
  answer: string;
  ctx: Context;
}

/** 苦手を多めに混ぜて 1 問作る。直前と同じ答えは重みを下げて続きにくくする */
export function makeQuestion(drill: Drill, history: AnswerRecord[], rng: Rng, prevAnswer?: string): Question {
  const ids = drill.choices.map((c) => c.id);
  const weights = choiceWeights(history, drill.id, ids).map((w, i) => (ids[i] === prevAnswer ? w / 3 : w));
  return { answer: weightedPick(ids, weights, rng), ctx: drill.makeContext(rng) };
}
