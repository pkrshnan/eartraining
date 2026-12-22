// A made-up plucked string for tests. Like a real one, its overtones are slightly sharp and can
// be louder than the note itself, which is what tricks pitch detection into the wrong octave.

import { frequencyOf } from "../../web/lib/notes";

export interface Pluck {
  midi: number;
  /** Seconds from the start of the recording. */
  at: number;
  /** Loudness of the note itself against its overtones. */
  fundamental?: number;
  cents?: number;
  volume?: number;
}

const OVERTONES = 14;
const STIFFNESS = 0.0001;

export function play(plucks: Pluck[], seconds: number, sampleRate: number, noise = 0.0003) {
  const out = new Float32Array(Math.ceil(seconds * sampleRate));
  const random = seeded(7);
  for (let i = 0; i < out.length; i++) {
    out[i] = (random() * 2 - 1) * noise;
  }
  plucks.forEach((pluck, index) => {
    const until = plucks[index + 1]?.at ?? seconds;
    addPluck(out, pluck, until, sampleRate, random);
  });
  return out;
}

function addPluck(
  out: Float32Array,
  pluck: Pluck,
  until: number,
  sampleRate: number,
  random: () => number,
): void {
  const f0 = frequencyOf(pluck.midi + (pluck.cents ?? 0) / 100);
  const volume = pluck.volume ?? 0.15;
  const start = Math.round(pluck.at * sampleRate);
  // The next pick stops the string, with a short tail, as it does when a string is played again.
  const end = Math.min(out.length, Math.round((until + 0.02) * sampleRate));
  for (let i = start; i < end; i++) {
    const t = (i - start) / sampleRate;
    const damp = t > until - pluck.at ? 1 - (t - (until - pluck.at)) / 0.02 : 1;
    const pick = Math.exp(-t * 400) * (random() * 2 - 1) * 0.5;
    out[i] = (out[i] ?? 0) + volume * damp * (string(f0, t, pluck.fundamental ?? 0.4) + pick);
  }
}

function string(f0: number, t: number, fundamental: number): number {
  let sum = 0;
  for (let n = 1; n <= OVERTONES; n++) {
    const frequency = f0 * n * Math.sqrt(1 + STIFFNESS * n * n);
    if (frequency > 18_000) {
      break;
    }
    const loudness = n === 1 ? fundamental : 1 / n ** 0.9;
    sum += loudness * Math.exp(-t * (1 + n * 0.8)) * Math.sin(2 * Math.PI * frequency * t + n);
  }
  return sum;
}

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}
