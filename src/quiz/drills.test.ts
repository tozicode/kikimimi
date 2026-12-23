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
          expect(r.chords.length).toBeGreaterThan(0);
          // ピアノの音域に収まる
          for (const n of r.chords.flat()) {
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
    expect(r.chords[0][0] % 12).toBe(5); // キー C の IV は F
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

  it("響きの色のドリルは、選択肢どうしの構成音が（最低音も含めて）重ならない", () => {
    // 転回で別のコードと同じ音になる種類（sus2 と sus4、6 と m7 など）を、答えの決まらない形で出さないため
    const signature = (notes: number[]) => {
      const bass = Math.min(...notes) % 12;
      return `${bass}:${[...new Set(notes.map((n) => n % 12))].sort((a, b) => a - b).join(",")}`;
    };
    for (const id of ["quality-sus", "quality-added", "tension-ninth", "tension-all"]) {
      const d = findDrill(id);
      const seen = new Map<string, string>();
      for (let rootPc = 0; rootPc < 12; rootPc++) {
        for (let inversion = 0; inversion < 12; inversion++) {
          for (const c of d.choices) {
            const sig = signature(d.render(c.id, { rootPc, inversion, low: 55 }).chords[0]);
            expect(seen.get(sig) ?? c.id).toBe(c.id);
            seen.set(sig, c.id);
          }
        }
      }
    }
  });

  it("add9 は 9th を上の和音の中に含み、構成音を正しく綴る", () => {
    const r = findDrill("quality-sus").render("add9", { rootPc: 0, inversion: 0, low: 60 });
    expect(r.chords).toEqual([[48, 60, 62, 64, 67]]);
    expect(r.detail).toBe("根音 C なら Cadd9（C・E・G・D）");
  });

  it("進行の書き取りは、上の和音の音域がそろい、詳細に構成音を出す", () => {
    const d = findDrill("progression-4");
    const ctx = { tonic: { letter: 0, acc: 0 } as const, inversion: 0, low: 60 };
    expect(d.render("0", ctx).chords).toEqual([[48, 60, 64, 67]]); // C（基本形）
    expect(d.render("3", ctx).chords).toEqual([[41, 60, 65, 69]]); // F/C の形
    expect(d.render("4", ctx).chords).toEqual([[43, 62, 67, 71]]); // G/D の形
    expect(d.render("5", ctx).detail).toBe("Am（A・C・E）");
  });

  it("次のドリルは同じトラックの中だけで進む", () => {
    expect(nextDrill("bass-degree")?.id).toBe("diatonic-primary");
    expect(nextDrill("diatonic-seventh")?.id).toBe("progression-2");
    expect(nextDrill("minor-progression")).toBeNull();
    expect(nextDrill("quality-basic")?.id).toBe("quality-triad");
  });

  it("ドリルの id は重ならない（記録が混ざらないように）", () => {
    expect(new Set(DRILLS.map((d) => d.id)).size).toBe(DRILLS.length);
  });

  it("キーの外のコードを、キーに合わせて綴る", () => {
    const ctx = { tonic: { letter: 0, acc: 0 } as const, inversion: 0, low: 60 };
    expect(findDrill("borrowed").render("♭VI", ctx).detail).toBe("キー C なら A♭（A♭・C・E♭）");
    expect(findDrill("secondary-dominant").render("III7", ctx).detail).toBe("キー C なら E7（E・G♯・B・D）");
  });

  it("マイナーキーは Im から数える", () => {
    const ctx = { tonic: { letter: 5, acc: 0 } as const, minor: true, inversion: 0, low: 60 };
    const d = findDrill("minor-triad");
    expect(d.render("V", ctx).detail).toBe("キー Am なら E（E・G♯・B）");
    expect(d.render("♭VI", ctx).detail).toBe("キー Am なら F（F・A・C）");
  });

  it("定番進行は 4 つのコードを続けて鳴らす", () => {
    const d = findDrill("pattern-all");
    const ctx = { tonic: { letter: 0, acc: 0 } as const, inversion: 0, low: 60 };
    for (const c of d.choices) expect(d.render(c.id, ctx).chords).toHaveLength(4);
    expect(d.render("marusa", ctx).detail).toBe("IVM7 → III7 → VIm7 → I7\nキー C なら FM7 → E7 → Am7 → C7");
  });
});
