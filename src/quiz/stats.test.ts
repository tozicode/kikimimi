import { describe, expect, it } from "vitest";
import { findDrill } from "./drills";
import { makeQuestion } from "./session";
import { type AnswerRecord, choiceWeights, confusions, isMastered, recentTally, tallyByAnswer, weightedPick } from "./stats";

const rec = (a: string, g: string, d = "x"): AnswerRecord => ({ d, a, g, t: 0 });

describe("集計", () => {
  it("直近 n 問の正答数", () => {
    const h = [rec("a", "b"), rec("a", "a"), rec("b", "b"), rec("a", "a", "other")];
    expect(recentTally(h, "x", 2)).toEqual({ correct: 2, total: 2 });
    expect(recentTally(h, "x")).toEqual({ correct: 2, total: 3 });
  });

  it("20 問そろって 85% 以上で次をすすめる", () => {
    const ok = [...Array(17)].map(() => rec("a", "a"));
    const ng = [...Array(3)].map(() => rec("a", "b"));
    expect(isMastered([...ok, ...ng], "x")).toBe(true);
    expect(isMastered([...ok, ...ng, rec("a", "b")], "x")).toBe(false);
    expect(isMastered(ok, "x")).toBe(false); // 20 問に満たない
  });

  it("正解ごとの正答数", () => {
    const t = tallyByAnswer([rec("a", "a"), rec("a", "b"), rec("b", "b")], "x");
    expect(t.get("a")).toEqual({ correct: 1, total: 2 });
    expect(t.get("b")).toEqual({ correct: 1, total: 1 });
  });

  it("混同の多い順", () => {
    const c = confusions([rec("a", "b"), rec("c", "d"), rec("c", "d"), rec("a", "a")], "x");
    expect(c).toEqual([
      { answer: "c", given: "d", count: 2 },
      { answer: "a", given: "b", count: 1 },
    ]);
  });
});

describe("出題の重み付け", () => {
  it("最近間違えた選択肢を重くする（3 回分まで）", () => {
    const h = [rec("a", "b"), rec("a", "c"), rec("b", "b"), ...[...Array(5)].map(() => rec("c", "a"))];
    expect(choiceWeights(h, "x", ["a", "b", "c"])).toEqual([5, 1, 7]);
  });

  it("重みに従って選ぶ", () => {
    expect(weightedPick(["a", "b"], [1, 3], () => 0.2)).toBe("a");
    expect(weightedPick(["a", "b"], [1, 3], () => 0.3)).toBe("b");
    expect(weightedPick(["a", "b"], [1, 3], () => 0.9999)).toBe("b");
  });

  it("出題は選択肢のどれかになる", () => {
    const d = findDrill("diatonic-triad");
    for (let i = 0; i < 50; i++) {
      const q = makeQuestion(d, [], Math.random, "0");
      expect(d.choices.map((c) => c.id)).toContain(q.answer[0]);
    }
  });

  it("進行の書き取りは、決まった数のコードを出し、同じコードを続けない", () => {
    const d = findDrill("progression-4");
    for (let i = 0; i < 200; i++) {
      const { answer } = makeQuestion(d, [], Math.random, "0");
      expect(answer).toHaveLength(4);
      for (let k = 1; k < 4; k++) expect(answer[k]).not.toBe(answer[k - 1]);
    }
  });

  it("外のコードを含む進行には、外のコードがちょうど 1 つ入る", () => {
    const d = findDrill("progression-outside");
    for (let i = 0; i < 200; i++) {
      const { answer } = makeQuestion(d, [], Math.random);
      expect(answer.filter((a) => d.exactlyOne!.includes(a))).toHaveLength(1);
      expect(answer).toHaveLength(3);
    }
  });
});
