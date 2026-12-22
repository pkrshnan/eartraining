import { describe, expect, test } from "bun:test";
import { frequencyOf } from "../../web/lib/notes";
import { chooseString, hearPitch, startTuner, type TunerState } from "../../web/lib/tuner";

const LOW_E = 5;
const A = 4;

function hold(state: TunerState, midi: number, cents: number, times = 6): TunerState {
  const pitch = frequencyOf(midi) * 2 ** (cents / 1200);
  return Array.from({ length: times }).reduce<TunerState>((now) => hearPitch(now, pitch), state);
}

describe("tuner", () => {
  test("finds the nearest string and how far out it is", () => {
    const { reading } = hold(startTuner(), 45, -18);
    expect(reading?.string).toBe(A);
    expect(reading?.cents).toBeCloseTo(-18, 5);
  });

  test("marks a string once it holds in tune, and unmarks it when it drifts", () => {
    const early = hold(startTuner(), 40, 1, 2);
    expect(early.tuned[LOW_E]).toBe(false);
    const done = hold(early, 40, 1);
    expect(done.tuned[LOW_E]).toBe(true);
    expect(hold(done, 40, 5).tuned[LOW_E]).toBe(true);
    expect(hold(done, 40, 9).tuned[LOW_E]).toBe(false);
  });

  test("a single wrong reading doesn't move the needle", () => {
    const steady = hold(startTuner(), 40, -10);
    const blip = hearPitch(steady, frequencyOf(40) * 2 ** (30 / 1200));
    expect(blip.reading?.cents).toBeCloseTo(-10, 5);
  });

  test("a chosen string is measured even when another is nearer", () => {
    const state = hold(chooseString(startTuner(), LOW_E), 40, 290);
    expect(state.reading?.string).toBe(LOW_E);
    expect(state.reading?.cents).toBeCloseTo(290, 5);
  });

  test("keeps the last reading after the string fades", () => {
    const state = hearPitch(hold(startTuner(), 45, 4), null);
    expect(state.sounding).toBe(false);
    expect(state.reading?.string).toBe(A);
  });
});
