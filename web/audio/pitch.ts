import { PitchDetector } from "pitchy";

export interface Pitch {
  frequency: number;
  clarity: number;
}

export type DetectPitch = (window: Float32Array, sampleRate: number) => Pitch;

export const WINDOW_SIZE = 2048;

export function createPitchDetector(size = WINDOW_SIZE): DetectPitch {
  const detector = PitchDetector.forFloat32Array(size);
  return (window, sampleRate) => {
    const [frequency, clarity] = detector.findPitch(window, sampleRate);
    return { frequency, clarity };
  };
}
