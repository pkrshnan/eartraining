import { describe, expect, test } from "bun:test";
import { findSweep, makeSweep, median } from "../../web/audio/delay";
import { play } from "./synth-guitar";

const RATE = 48_000;

function recordingWithSweepAt(at: number, volume: number): Float32Array {
  const recording = play([], 0.4, RATE, 0.002);
  makeSweep(RATE).forEach((sample, i) => {
    recording[at + i] = (recording[at + i] ?? 0) + sample * volume;
  });
  return recording;
}

describe("findSweep", () => {
  test("finds a quiet sweep to the sample", () => {
    expect(findSweep(recordingWithSweepAt(2064, 0.05), makeSweep(RATE))).toBe(2064);
  });

  test("finds a sweep with its polarity flipped", () => {
    expect(findSweep(recordingWithSweepAt(3000, -0.3), makeSweep(RATE))).toBe(3000);
  });

  test("finds nothing in noise or silence", () => {
    expect(findSweep(play([], 0.4, RATE, 0.01), makeSweep(RATE))).toBeNull();
    expect(findSweep(new Float32Array(9000), makeSweep(RATE))).toBeNull();
  });
});

test("median", () => {
  expect(median([5, 1, 3])).toBe(3);
  expect(median([4, 1, 3, 2])).toBe(2.5);
});
