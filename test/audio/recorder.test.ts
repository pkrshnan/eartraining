import { expect, test } from "bun:test";
import { Recorder, toWav } from "../../web/audio/recorder";

test("gives back recent sound and zeros for the rest", () => {
  const recorder = new Recorder(4, 1);
  recorder.push({ samples: new Float32Array([1, 2, 3]), at: 0 });
  recorder.push({ samples: new Float32Array([4, 5, 6]), at: 3 });
  expect([...recorder.between(2, 7)]).toEqual([3, 4, 5, 6, 0]);
  expect([...recorder.between(0, 3)]).toEqual([0, 0, 3]);
});

test("writes a 16-bit mono WAV", () => {
  const wav = new DataView(toWav(new Float32Array([0, 1, -2]), 48_000));
  expect(wav.byteLength).toBe(50);
  expect(wav.getUint32(24, true)).toBe(48_000);
  expect([44, 46, 48].map((at) => wav.getInt16(at, true))).toEqual([0, 32_767, -32_767]);
});
