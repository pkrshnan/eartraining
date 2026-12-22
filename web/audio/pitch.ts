// Finds the pitch of one note in a short stretch of audio. The McLeod method (pitchy) sits behind
// an interface so another detector can replace it without touching the rest of the app.

import { PitchDetector } from "pitchy";

export interface Pitch {
  frequency: number;
  /** 0 to 1: how clearly the sound repeats. A ringing string is above 0.9; noise is well below. */
  clarity: number;
}

export type DetectPitch = (window: Float32Array, sampleRate: number) => Pitch;

/** About 43 ms at 48 kHz: three and a half cycles of the low E string. */
export const WINDOW_SIZE = 2048;

export function createPitchDetector(size = WINDOW_SIZE): DetectPitch {
  const detector = PitchDetector.forFloat32Array(size);
  return (window, sampleRate) => {
    const [frequency, clarity] = detector.findPitch(window, sampleRate);
    return { frequency, clarity };
  };
}
