import { describe, expect, it } from "vitest";
import { DRILLS, findDrill } from "./drills";
import { listeningItem, voiceFile, voiceFiles } from "./listening";

describe("聞き流し", () => {
  it("読み上げのファイル名は、大文字と小文字を区別しなくても重ならない", () => {
    const label = (label: string) => voiceFile({ id: "x", label });
    expect(label("VIIm(♭5)")).toBe("VIImin-b5");
    expect(label("M7(♯11)")).toBe("maj7-s11");
    expect(label("dim7")).toBe("dim7");
    const byLabel = new Map(DRILLS.flatMap((d) => d.choices.map((c) => [c.label, voiceFile(c).toLowerCase()])));
    expect(new Set(byLabel.values()).size).toBe(byLabel.size);
  });

  it("どのドリルのどの答えにも、読み上げがそろっている", () => {
    const files = Object.keys(import.meta.glob("/public/voices/zundamon/*.mp3"));
    for (const d of DRILLS) {
      for (const c of d.choices) {
        for (const f of voiceFiles(d, [c.id])) expect(files).toContain(`/public/voices/zundamon/${f}.mp3`);
      }
    }
  });

  it("進行の答えは、短い声をつないで読む", () => {
    expect(voiceFiles(findDrill("progression-3"), ["3", "4", "0"])).toEqual([
      "prefix", "word-IV", "word-V", "word-I", "suffix",
    ]);
  });

  it("進行は、続けて鳴らす音を 3 回とも同じ並びで鳴らす", () => {
    const drill = findDrill("progression-3");
    const ctx = { tonic: { letter: 0, acc: 0 } as const, inversion: 0, low: 60 };
    const played = listeningItem(drill, { answer: ["3", "4", "0"], ctx }, 3).events.slice(4).map((e) => e.notes);
    expect(played).toHaveLength(9);
    expect(played.slice(3, 6)).toEqual(played.slice(0, 3));
    expect(played.slice(6)).toEqual(played.slice(0, 3));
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
