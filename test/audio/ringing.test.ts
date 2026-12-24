import { expect, test } from "bun:test";
import { rms } from "../../web/audio/level";
import { Ringing } from "../../web/audio/ringing";
import { play } from "./synth-guitar";

test("predicts how a ringing string carries on", () => {
  const sound = play([{ midi: 57, at: 0 }], 1, 48_000);
  const from = 14_000;
  const ringing = new Ringing(sound.slice(from - 4096, from), 512);
  const predicted = [...ringing.next(512), ...ringing.next(512)];
  const real = sound.slice(from, from + 1024);
  const error = real.map((sample, i) => sample - (predicted[i] ?? 0));
  expect(rms(error) / rms(real)).toBeLessThan(0.1);
});

test("predicts silence after silence", () => {
  const ringing = new Ringing(new Float32Array(4096), 512);
  expect(ringing.next(512).every((sample) => sample === 0)).toBe(true);
});
