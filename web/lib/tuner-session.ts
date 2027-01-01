import { FinePitch } from "../audio/fine-pitch";
import type { Guitar, Sound } from "./guitar";
import { Store } from "./store";
import { chooseString, hearPitch, startTuner, type TunerState } from "./tuner";

const CHUNKS_PER_READING = 4;

export class TunerSession {
  readonly store = new Store<TunerState>(startTuner());
  private pitch: FinePitch | null = null;
  private chunks = 0;

  constructor(private readonly guitar: Guitar) {}

  start(): () => void {
    this.pitch = null;
    return this.guitar.listen((sound) => this.take(sound));
  }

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
