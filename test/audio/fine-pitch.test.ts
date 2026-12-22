import { describe, expect, test } from "bun:test";
import { FinePitch } from "../../web/audio/fine-pitch";
import { frequencyOf, STRINGS } from "../../web/lib/notes";
import { play } from "./synth-guitar";

const CHUNK = 512;

/** Every reading from 0.2 s after the pick to 1.2 s, in cents from the note asked for. */
function readings(midi: number, cents: number, sampleRate: number, fundamental: number): number[] {
  const audio = play([{ midi, at: 0, cents, fundamental }], 1.2, sampleRate);
  const pitch = new FinePitch(sampleRate);
  const found: number[] = [];
  for (let at = 0; at + CHUNK <= audio.length; at += CHUNK) {
    pitch.push(audio.slice(at, at + CHUNK));
    const hz = at > 0.2 * sampleRate ? pitch.read() : null;
    if (hz !== null) {
      found.push(1200 * Math.log2(hz / frequencyOf(midi)));
    }
  }
  return found;
}

describe("FinePitch", () => {
  for (const { name, open: midi } of STRINGS) {
    test(`reads the ${name} string to within 1.5 cents`, () => {
      for (const [sampleRate, cents, fundamental] of [
        [48_000, 0, 1],
        [48_000, -23, 0.3],
        [44_100, 14, 0.3],
      ] as const) {
        const found = readings(midi, cents, sampleRate, fundamental);
        expect(found.length).toBeGreaterThan(60);
        expect(Math.max(...found.map((each) => Math.abs(each - cents)))).toBeLessThan(1.5);
      }
    });
  }

  test("hears nothing in silence", () => {
    expect(new FinePitch(48_000).read()).toBeNull();
  });
});
