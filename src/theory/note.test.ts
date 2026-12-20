import { describe, expect, it } from "vitest";
import { noteName, parseNote, pitchClass, spellingsOf, transpose } from "./note";

describe("音名", () => {
  it("ピッチクラスを計算する", () => {
    expect(pitchClass(parseNote("C"))).toBe(0);
    expect(pitchClass(parseNote("B#"))).toBe(0);
    expect(pitchClass(parseNote("Cb"))).toBe(11);
    expect(pitchClass(parseNote("F#"))).toBe(6);
  });

  it("記号つきで表示する", () => {
    expect(noteName(parseNote("F#"))).toBe("F♯");
    expect(noteName(parseNote("Bb"))).toBe("B♭");
    expect(noteName(parseNote("Ebb"))).toBe("E𝄫");
  });

  it("音程を文字名ごと綴る", () => {
    // D♭ の長3度上は F（E♯ ではない）
    expect(noteName(transpose(parseNote("Db"), 2, 4))).toBe("F");
    // E の長3度上は G♯（A♭ ではない）
    expect(noteName(transpose(parseNote("E"), 2, 4))).toBe("G♯");
    // C の減7度上は B𝄫
    expect(noteName(transpose(parseNote("C"), 6, 9))).toBe("B𝄫");
    // B の完全5度上は F♯
    expect(noteName(transpose(parseNote("B"), 4, 7))).toBe("F♯");
  });

  it("ピッチクラスの綴りの候補を幹音・♯・♭の順に返す", () => {
    expect(spellingsOf(1).map(noteName)).toEqual(["C♯", "D♭"]);
    expect(spellingsOf(0).map(noteName)).toEqual(["C", "B♯"]);
    expect(spellingsOf(4).map(noteName)).toEqual(["E", "F♭"]);
  });
});
