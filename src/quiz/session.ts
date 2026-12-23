// 出題を作る。

import type { Context, Drill, Rng } from "./drills";
import { type AnswerRecord, choiceWeights, weightedPick } from "./stats";

export interface Question {
  /** 正解の選択肢（鳴らす順。進行の書き取り以外は 1 つ） */
  answer: string[];
  ctx: Context;
}

/**
 * 苦手を多めに混ぜて 1 問作る。直前の問題の最後と同じ答えは重みを下げて続きにくくし、
 * 進行の中では同じコードを続けない。exactlyOne のあるドリルでは、そのうちの 1 つだけを混ぜる。
 */
export function makeQuestion(drill: Drill, history: AnswerRecord[], rng: Rng, prevAnswer?: string): Question {
  const ids = drill.choices.map((c) => c.id);
  const base = choiceWeights(history, drill.id, ids);
  const answer: string[] = [];
  const oneAt = Math.floor(rng() * drill.length);
  for (let i = 0; i < drill.length; i++) {
    const prev = i === 0 ? prevAnswer : answer[i - 1];
    const weights = base.map((w, k) => {
      if (drill.exactlyOne && drill.exactlyOne.includes(ids[k]) !== (i === oneAt)) return 0;
      return ids[k] !== prev ? w : i === 0 ? w / 3 : 0;
    });
    answer.push(weightedPick(ids, weights, rng));
  }
  return { answer, ctx: drill.makeContext(rng) };
}
