import { describe, expect, it } from "vitest";
import { arpeggio, bassNote, cadence, closeVoicing, lowestAtOrAbove, tensionVoicing } from "./voicing";

describe("ボイシング", () => {
  it("low 以上で最も低い位置を返す", () => {
    expect(lowestAtOrAbove(0, 60)).toBe(60);
    expect(lowestAtOrAbove(0, 61)).toBe(72);
    expect(lowestAtOrAbove(11, 60)).toBe(71);
  });

  it("密集配置で転回形を作る", () => {
    // C メジャー（C E G）
    expect(closeVoicing([0, 4, 7], 0, 60)).toEqual([60, 64, 67]);
    expect(closeVoicing([0, 4, 7], 1, 60)).toEqual([64, 67, 72]);
    expect(closeVoicing([0, 4, 7], 2, 60)).toEqual([67, 72, 76]);
  });

  it("密集配置は 1 オクターブ ＋ α に収まり、音は昇順", () => {
    for (let inv = 0; inv < 4; inv++) {
      for (let low = 48; low < 64; low++) {
        const v = closeVoicing([2, 5, 9, 0], inv, low);
        expect(v[0]).toBeGreaterThanOrEqual(low);
        expect(v[0]).toBeLessThan(low + 12);
        expect(v[v.length - 1] - v[0]).toBeLessThan(12);
        for (let i = 1; i < v.length; i++) expect(v[i]).toBeGreaterThan(v[i - 1]);
      }
    }
  });

  it("ベースは E2〜D♯3 に置く", () => {
    for (let pc = 0; pc < 12; pc++) {
      const b = bassNote(pc);
      expect(b).toBeGreaterThanOrEqual(40);
      expect(b).toBeLessThan(52);
      expect(b % 12).toBe(pc);
    }
  });

  it("カデンツは I–IV–V7–I の 4 つの和音", () => {
    const c = cadence(0);
    expect(c).toHaveLength(4);
    expect(c.map((e) => e.notes.map((n) => n % 12).sort((a, b) => a - b))).toEqual([
      [0, 0, 4, 7],
      [0, 5, 5, 9],
      [2, 5, 7, 7, 11],
      [0, 0, 4, 7],
    ]);
  });

  it("分散和音は低い音から鳴らす", () => {
    const a = arpeggio([67, 60, 64]);
    expect(a.map((e) => e.notes[0])).toEqual([60, 64, 67]);
  });
});

describe("テンションとマイナーの配置", () => {
  it("テンションは 3・5・7 度より上に置く", () => {
    // C7(♯9)：♯9（E♭）が 3 度（E）のすぐ下に来ない
    for (const inversion of [0, 1, 2]) {
      const notes = tensionVoicing([0, 4, 7, 10, 3], inversion, 55);
      expect(notes[0]).toBe(48);
      expect(Math.max(...notes) % 12).toBe(3);
      expect([...notes].sort((a, b) => a - b)).toEqual(notes);
    }
  });

  it("短調のカデンツは Im–IVm–V7–Im", () => {
    const pcs = cadence(9, true).map((e) => [...new Set(e.notes.map((n) => n % 12))].sort((a, b) => a - b));
    expect(pcs).toEqual([[0, 4, 9], [2, 5, 9], [2, 4, 8, 11], [0, 4, 9]]);
  });
});
