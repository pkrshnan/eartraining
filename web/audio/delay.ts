// Measures how long sound takes to leave the browser and come back. A short rising sweep is
// played and then looked for in the recording; a sweep has one sharp match, unlike a beep.

export const SWEEP_SECONDS = 0.03;

export function makeSweep(sampleRate: number): Float32Array<ArrayBuffer> {
  const length = Math.round(SWEEP_SECONDS * sampleRate);
  const sweep = new Float32Array(length);
  const [from, to] = [500, 6000];
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const phase = 2 * Math.PI * (from * t + ((to - from) * t * t) / (2 * SWEEP_SECONDS));
    const fade = Math.sin((Math.PI * i) / (length - 1)) ** 2;
    sweep[i] = 0.5 * fade * Math.sin(phase);
  }
  return sweep;
}

/** Where the sweep starts in a recording, or null when nothing matches it well. */
export function findSweep(recording: Float32Array, sweep: Float32Array): number | null {
  let best = 0;
  let bestAt = -1;
  const sweepEnergy = energy(sweep, 0, sweep.length);
  for (let at = 0; at + sweep.length <= recording.length; at++) {
    let dot = 0;
    for (let i = 0; i < sweep.length; i++) {
      dot += (recording[at + i] ?? 0) * (sweep[i] ?? 0);
    }
    const strength = Math.abs(dot);
    if (strength > best) {
      best = strength;
      bestAt = at;
    }
  }
  if (bestAt < 0) {
    return null;
  }
  const match = best / Math.sqrt(sweepEnergy * energy(recording, bestAt, sweep.length) || 1);
  return match > 0.5 ? bestAt : null;
}

function energy(samples: Float32Array, from: number, length: number): number {
  let sum = 0;
  for (let i = from; i < from + length; i++) {
    sum += (samples[i] ?? 0) ** 2;
  }
  return sum;
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  const upper = sorted[middle] ?? 0;
  return sorted.length % 2 === 1 ? upper : ((sorted[middle - 1] ?? 0) + upper) / 2;
}
