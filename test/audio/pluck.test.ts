import { expect, test } from "bun:test";
import { FinePitch } from "../../web/audio/fine-pitch";
import { makePluck } from "../../web/audio/pluck";
import { frequencyOf } from "../../web/lib/notes";

test("plucked notes are in tune across the phrases' range", () => {
  for (const sampleRate of [48_000, 44_100]) {
    for (let midi = 45; midi <= 72; midi++) {
      const sound = makePluck(frequencyOf(midi), 0.6, sampleRate);
      const pitch = new FinePitch(sampleRate);
      pitch.push(sound.slice(4000, 4000 + 6144));
      const cents = 1200 * Math.log2((pitch.read() ?? 1) / frequencyOf(midi));
      expect(Math.abs(cents)).toBeLessThan(4);
    }
  }
});

test("plucks are loud at the start and silent at the end", () => {
  const sound = makePluck(220, 1, 48_000);
  expect(sound.reduce((most, each) => Math.max(most, Math.abs(each)), 0)).toBeCloseTo(0.5, 5);
  expect(Math.abs(sound.at(-1) ?? 1)).toBeLessThan(0.001);
});
