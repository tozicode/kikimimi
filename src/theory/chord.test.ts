import { describe, expect, it } from "vitest";
import { MAJOR_KEYS, chordName, chordTones, chordWithTones, romanName, scaleNote, spellRoot } from "./chord";
import { noteName, parseNote } from "./note";

const names = (ns: ReturnType<typeof chordTones>) => ns.map(noteName);

describe("コードの構成音", () => {
  it("各種類を正しく綴る", () => {
    const C = parseNote("C");
    expect(names(chordTones(C, "M"))).toEqual(["C", "E", "G"]);
    expect(names(chordTones(C, "m"))).toEqual(["C", "E♭", "G"]);
    expect(names(chordTones(C, "dim"))).toEqual(["C", "E♭", "G♭"]);
    expect(names(chordTones(C, "aug"))).toEqual(["C", "E", "G♯"]);
    expect(names(chordTones(C, "M7"))).toEqual(["C", "E", "G", "B"]);
    expect(names(chordTones(C, "7"))).toEqual(["C", "E", "G", "B♭"]);
    expect(names(chordTones(C, "m7"))).toEqual(["C", "E♭", "G", "B♭"]);
    expect(names(chordTones(C, "m7b5"))).toEqual(["C", "E♭", "G♭", "B♭"]);
    expect(names(chordTones(C, "dim7"))).toEqual(["C", "E♭", "G♭", "B𝄫"]);
  });

  it("コード名と構成音を並べて表示する", () => {
    expect(chordWithTones(parseNote("F"), "M")).toBe("F（F・A・C）");
    expect(chordName(parseNote("B"), "m7b5")).toBe("Bm7(♭5)");
  });
});

describe("根音の綴りの選択", () => {
  it("ダブルシャープ・ダブルフラットを避ける", () => {
    for (let pc = 0; pc < 12; pc++) {
      for (const q of ["M", "m", "dim", "aug", "M7", "7", "m7", "m7b5"] as const) {
        const tones = chordTones(spellRoot(pc, q), q);
        expect(tones.every((t) => Math.abs(t.acc) <= 1), `${pc} ${q}`).toBe(true);
      }
    }
  });

  it("変化記号の少ない綴りを選ぶ", () => {
    expect(noteName(spellRoot(1, "M"))).toBe("D♭"); // C♯ major は ♯ が 3 つ
    expect(noteName(spellRoot(6, "m"))).toBe("F♯"); // G♭m は B𝄫 になる
    expect(noteName(spellRoot(10, "M"))).toBe("B♭");
  });
});

describe("長調のダイアトニック", () => {
  it("どのキーでも音階の音は文字名が 1 つずつ進む", () => {
    for (const tonic of MAJOR_KEYS) {
      const letters = [0, 1, 2, 3, 4, 5, 6].map((d) => scaleNote(tonic, d).letter);
      expect(letters).toEqual([0, 1, 2, 3, 4, 5, 6].map((d) => (tonic.letter + d) % 7));
    }
  });

  it("キー D♭ の IV は G♭", () => {
    expect(noteName(scaleNote(parseNote("Db"), 3))).toBe("G♭");
  });

  it("キー F♯ の VII は E♯", () => {
    expect(noteName(scaleNote(parseNote("F#"), 6))).toBe("E♯");
  });

  it("度数表記", () => {
    expect(romanName(1, false)).toBe("IIm");
    expect(romanName(6, false)).toBe("VIIm(♭5)");
    expect(romanName(4, true)).toBe("V7");
    expect(romanName(0, true)).toBe("IM7");
  });
});
