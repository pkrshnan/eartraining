// Remembers the last few seconds of sound, so a note can be saved after it has been recognised.

import type { AudioChunk } from "./capture";

export class Recorder {
  private readonly ring: Float32Array;
  private end = 0;

  constructor(
    readonly sampleRate: number,
    seconds = 4,
  ) {
    this.ring = new Float32Array(Math.ceil(seconds * sampleRate));
  }

  push({ samples, at }: AudioChunk): void {
    for (let i = 0; i < samples.length; i++) {
      this.ring[(at + i) % this.ring.length] = samples[i] ?? 0;
    }
    this.end = at + samples.length;
  }

  /** The sound from one point on the audio clock to another; zeros where it has none. */
  between(from: number, to: number): Float32Array<ArrayBuffer> {
    const out = new Float32Array(Math.max(0, to - from));
    const oldest = Math.max(0, this.end - this.ring.length);
    for (let i = 0; i < out.length; i++) {
      const at = from + i;
      out[i] = at >= oldest && at < this.end ? (this.ring[at % this.ring.length] ?? 0) : 0;
    }
    return out;
  }
}

/** A 16-bit mono WAV file. */
export function toWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const bytes = samples.length * 2;
  const view = new DataView(new ArrayBuffer(44 + bytes));
  const text = (at: number, word: string) => {
    for (let i = 0; i < word.length; i++) {
      view.setUint8(at + i, word.charCodeAt(i));
    }
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, bytes, true);
  samples.forEach((sample, i) => {
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 32_767, true);
  });
  return view.buffer;
}
