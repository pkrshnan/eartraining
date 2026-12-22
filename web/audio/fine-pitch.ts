// Measures pitch closely enough to tune by. Stiff strings have sharp overtones, which pull the
// usual detector sharp, so this finds the note first and then times its lowest partial alone.

import { createPitchDetector, type DetectPitch } from "./pitch";

const SPAN = 4096;
const HOP = 2048;
const HELD = SPAN + HOP;
const MIN_CLARITY = 0.9;
/** If the two methods differ by more than this, the lowest partial is too weak to trust. */
const MAX_CORRECTION_CENTS = 40;

const FADE = Float32Array.from(
  { length: SPAN },
  (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SPAN),
);

export class FinePitch {
  private readonly held = new Float32Array(HELD);

  constructor(
    private readonly sampleRate: number,
    private readonly detect: DetectPitch = createPitchDetector(SPAN),
  ) {}

  push(chunk: Float32Array): void {
    this.held.copyWithin(0, chunk.length);
    this.held.set(chunk, HELD - chunk.length);
  }

  /** The pitch of the last eighth of a second in Hz, or null if there is no clear note. */
  read(): number | null {
    const { frequency, clarity } = this.detect(this.held.subarray(HOP), this.sampleRate);
    if (clarity < MIN_CLARITY || frequency <= 0) {
      return null;
    }
    const fine = this.lowestPartial(frequency);
    const correction = Math.abs(1200 * Math.log2(fine / frequency));
    return correction < MAX_CORRECTION_CENTS ? fine : frequency;
  }

  /** How far the partial's phase moves between two overlapping stretches gives its frequency. */
  private lowestPartial(guess: number): number {
    const step = (2 * Math.PI * guess) / this.sampleRate;
    const moved = this.phase(HOP, step) - this.phase(0, step) - step * HOP;
    const extra = moved - 2 * Math.PI * Math.round(moved / (2 * Math.PI));
    return guess + (extra * this.sampleRate) / (2 * Math.PI * HOP);
  }

  private phase(from: number, step: number): number {
    let real = 0;
    let imaginary = 0;
    for (let i = 0; i < SPAN; i++) {
      const sample = (this.held[from + i] ?? 0) * (FADE[i] ?? 0);
      real += sample * Math.cos(step * i);
      imaginary -= sample * Math.sin(step * i);
    }
    return Math.atan2(imaginary, real);
  }
}
