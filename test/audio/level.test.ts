import { expect, test } from "bun:test";
import { levelAdvice, noiseWord, peak, rms, toDb } from "../../web/audio/level";

test("levels are in dB below full scale", () => {
  expect(toDb(1)).toBe(0);
  expect(toDb(0.5)).toBeCloseTo(-6, 1);
  expect(toDb(0)).toBe(-100);
  expect(rms(new Float32Array([0.5, -0.5]))).toBeCloseTo(0.5);
  expect(peak(new Float32Array([0.2, -0.7]))).toBeCloseTo(0.7);
});

test("advice follows the loudest recent peak", () => {
  expect([-70, -40, -12, -0.2].map(levelAdvice)).toEqual([
    "Play a string",
    "Too quiet",
    "Good",
    "Too loud",
  ]);
  expect([-80, -55, -30].map(noiseWord)).toEqual(["Low", "Some", "High"]);
});
