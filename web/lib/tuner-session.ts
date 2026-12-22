// Runs the tuner on the shared guitar input.

import { FinePitch } from "../audio/fine-pitch";
import type { Guitar, Sound } from "./guitar";
import { Store } from "./store";
import { chooseString, hearPitch, startTuner, type TunerState } from "./tuner";

/** About 23 readings a second at 48 kHz: quick to follow a peg, slow enough to read. */
const CHUNKS_PER_READING = 4;

export class TunerSession {
  readonly store = new Store<TunerState>(startTuner());
  private pitch: FinePitch | null = null;
  private chunks = 0;

  constructor(private readonly guitar: Guitar) {}

  /** Listens until the returned function is called. The strings already tuned are kept. */
  start(): () => void {
    this.pitch = null;
    return this.guitar.listen((sound) => this.take(sound));
  }

  /** Tunes one string, or whichever is played when given null. */
  choose(string: number | null): void {
    this.store.set(chooseString(this.store.value, string));
  }

  private take({ chunk, live, audio }: Sound): void {
    this.pitch ??= new FinePitch(audio.sampleRate);
    this.pitch.push(chunk.samples);
    this.chunks += 1;
    if (this.chunks % CHUNKS_PER_READING === 0) {
      const frequency = live.audible ? this.pitch.read() : null;
      this.store.set(hearPitch(this.store.value, frequency));
    }
  }
}
