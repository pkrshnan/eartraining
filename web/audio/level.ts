// Loudness in dBFS: 0 is the loudest the input can carry, and quieter sounds are negative.

export const SILENCE_DB = -100;

export function toDb(amplitude: number): number {
  return amplitude > 0 ? Math.max(SILENCE_DB, 20 * Math.log10(amplitude)) : SILENCE_DB;
}

export function rms(samples: Float32Array): number {
  let sum = 0;
  for (const sample of samples) {
    sum += sample * sample;
  }
  return Math.sqrt(sum / Math.max(1, samples.length));
}

export function peak(samples: Float32Array): number {
  let highest = 0;
  for (const sample of samples) {
    highest = Math.max(highest, Math.abs(sample));
  }
  return highest;
}

export type LevelAdvice = "Play a string" | "Too quiet" | "Good" | "Too loud";

/** Judges the loudest recent peak. Above -1 dB the input is about to clip, which bends the wave. */
export function levelAdvice(peakDb: number): LevelAdvice {
  if (peakDb > -1) {
    return "Too loud";
  }
  if (peakDb > -30) {
    return "Good";
  }
  return peakDb > -50 ? "Too quiet" : "Play a string";
}

export function noiseWord(noiseDb: number): string {
  if (noiseDb < -60) {
    return "Low";
  }
  return noiseDb < -48 ? "Some" : "High";
}
