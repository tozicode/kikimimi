import { describe, expect, it } from "vitest";
import { DRILLS, findDrill, nextDrill } from "./drills";

/** 再現できる疑似乱数 */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe("ドリル", () => {
  it("どの選択肢も、どんな状況でも鳴らせる", () => {
    const rng = seeded(1);
    for (const drill of DRILLS) {
      for (let i = 0; i < 200; i++) {
        const ctx = drill.makeContext(rng);
        for (const c of drill.choices) {
          const r = drill.render(c.id, ctx);
          expect(r.notes.length).toBeGreaterThan(0);
          // ピアノの音域に収まる
          for (const n of r.notes) {
            expect(n).toBeGreaterThanOrEqual(21);
            expect(n).toBeLessThanOrEqual(108);
          }
          expect(r.detail).not.toMatch(/undefined/);
        }
      }
    }
  });

  it("トラック①の和音はベースが根音", () => {
    const d = findDrill("diatonic-triad");
    const r = d.render("3", { tonic: { letter: 0, acc: 0 }, inversion: 2, low: 55 });
    expect(r.notes[0] % 12).toBe(5); // キー C の IV は F
    expect(r.title).toBe("IV");
    expect(r.detail).toBe("キー C なら F（F・A・C）");
  });

  it("ベースの度数はローマ数字で答え、音名は参考として添える", () => {
    const d = findDrill("bass-degree");
    expect(d.choices.map((c) => c.label)).toEqual(["I", "II", "III", "IV", "V", "VI", "VII"]);
    const r = d.render("2", { tonic: { letter: 5, acc: 0 }, inversion: 0, low: 55 });
    expect(r.title).toBe("III");
    expect(r.detail).toBe("キー A なら C♯");
  });

  it("同じ状況なら同じ選択肢は同じ音になる（聴き比べのため）", () => {
    const d = findDrill("quality-seventh");
    const ctx = { rootPc: 3, inversion: 1, low: 50 };
    expect(d.render("m7", ctx)).toEqual(d.render("m7", ctx));
  });

  it("トラック②は根音の綴りを答えの表示に出す", () => {
    const d = findDrill("quality-triad");
    expect(d.render("m", { rootPc: 6, inversion: 0, low: 48 }).detail).toBe("根音 F♯ なら F♯m（F♯・A・C♯）");
  });

  it("次のドリルは同じトラックの中だけで進む", () => {
    expect(nextDrill("bass-degree")?.id).toBe("diatonic-primary");
    expect(nextDrill("diatonic-seventh")).toBeNull();
    expect(nextDrill("quality-basic")?.id).toBe("quality-triad");
  });
});
