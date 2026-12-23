import { describe, expect, it } from "vitest";
import { DRILLS, findDrill } from "./drills";
import { listeningItem, voiceFile } from "./listening";

describe("聞き流し", () => {
  it("読み上げのファイル名は、大文字と小文字を区別しなくても重ならない", () => {
    expect(voiceFile("VIIm(♭5)")).toBe("VIImin-b5");
    expect(voiceFile("M7(♯11)")).toBe("maj7-s11");
    const labels = new Set(DRILLS.flatMap((d) => d.choices.map((c) => c.label)));
    expect(new Set([...labels].map((l) => voiceFile(l).toLowerCase())).size).toBe(labels.size);
  });

  it("対応しているドリルの読み上げがそろっている", () => {
    const files = Object.keys(import.meta.glob("/public/voices/zundamon/*.mp3"));
    for (const c of findDrill("diatonic-triad").choices) {
      expect(files).toContain(`/public/voices/zundamon/${voiceFile(c.label)}.mp3`);
    }
  });

  it("カデンツ → 出題 2 回 → 1 秒あけて答え → もう一度和音の順に並べる", () => {
    const drill = findDrill("diatonic-triad");
    const ctx = { tonic: { letter: 0, acc: 0 } as const, inversion: 0, low: 60 };
    const item = listeningItem(drill, { answer: ["3"], ctx }, 2);
    const chord = drill.render("3", ctx).chords[0];
    const played = item.events.slice(4); // 先頭の 4 つはカデンツ
    expect(played.map((e) => e.notes)).toEqual([chord, chord, chord]);
    expect(item.voiceAt - (played[1].at + played[1].dur)).toBeCloseTo(1);
    expect(played[2].at).toBeGreaterThan(item.voiceAt + 2);
    expect(item.duration).toBeGreaterThan(played[2].at + played[2].dur);
  });
});
