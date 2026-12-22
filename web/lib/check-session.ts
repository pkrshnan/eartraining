// Runs a guitar check: listens to the shared guitar input, keeps score and saves.

import { type SavedCheck, saveCheck, saveClip } from "../api";
import { type Delay, measureDelay } from "../audio/measure-delay";
import type { HeardNote } from "../audio/note-tracker";
import { Recorder, toWav } from "../audio/recorder";
import { type Check, hear, retryWrong, skip, startCheck } from "./check";
import type { Guitar, Sound } from "./guitar";
import { inputProblem } from "./input-problem";
import type { Position } from "./notes";
import { Store } from "./store";

export interface CheckView {
  check: Check;
  delay: Delay | "measuring" | "not found" | null;
  recogniseMs: number[];
  problem: string | null;
  saved: boolean;
}

const CLIP = { before: 0.1, after: 0.7 };

export class CheckSession {
  readonly store = new Store<CheckView>({
    check: startCheck(),
    delay: null,
    recogniseMs: [],
    problem: null,
    saved: true,
  });

  private readonly id = sessionId(new Date());
  private readonly clips = new Map<string, number>();
  private recorder: Recorder | null = null;
  private saving: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly guitar: Guitar) {}

  /** Listens until the returned function is called. Progress is kept in between. */
  start(): () => void {
    this.recorder = null;
    return this.guitar.listen((sound) => this.take(sound));
  }

  skip(): void {
    this.store.set({ check: skip(this.store.value.check) });
  }

  retryWrong(): void {
    this.store.set({ check: retryWrong(this.store.value.check) });
    this.saveSoon();
  }

  async measureDelay(): Promise<void> {
    const { audio, store } = this.guitar;
    if (audio === null || this.store.value.delay === "measuring") {
      return;
    }
    this.store.set({ delay: "measuring", problem: null });
    try {
      const delay = await measureDelay(audio, store.value.input.deviceId);
      this.store.set({ delay: delay ?? "not found" });
      this.saveSoon();
    } catch (error) {
      this.store.set({ delay: null, problem: inputProblem(error) });
    }
  }

  private take({ chunk, heard, audio }: Sound): void {
    this.recorder ??= new Recorder(audio.sampleRate);
    this.recorder.push(chunk);
    // The sweeps would be taken for notes.
    if (heard !== null && this.store.value.delay !== "measuring") {
      this.score(heard, chunk.samples.length, audio.sampleRate);
    }
  }

  private score(note: HeardNote, chunkSize: number, sampleRate: number): void {
    const before = this.store.value;
    const position = before.check.queue[0];
    const check = hear(before.check, note);
    if (position === undefined || check === before.check) {
      return;
    }
    const seconds = (note.knownAt - note.pickedAt + chunkSize) / sampleRate;
    this.store.set({ check, recogniseMs: [...before.recogniseMs, seconds * 1000] });
    this.saveClip(position, note);
    this.saveSoon();
  }

  private saveClip(position: Position, note: HeardNote): void {
    const recorder = this.recorder;
    if (recorder === null) {
      return;
    }
    const place = `s${position.string + 1}-f${String(position.fret).padStart(2, "0")}`;
    const tries = (this.clips.get(place) ?? 0) + 1;
    this.clips.set(place, tries);
    const { sampleRate } = recorder;
    const from = Math.round(note.pickedAt - CLIP.before * sampleRate);
    const to = Math.round(note.pickedAt + CLIP.after * sampleRate);
    setTimeout(() => {
      const wav = toWav(recorder.between(from, to), sampleRate);
      void this.keep(saveClip(this.id, `${place}-try${tries}`, wav));
    }, CLIP.after * 1000);
  }

  private saveSoon(): void {
    clearTimeout(this.saving);
    this.saving = setTimeout(() => void this.keep(saveCheck(this.id, this.summary())), 400);
  }

  private async keep(saving: Promise<void>): Promise<void> {
    const saved = await saving.then(
      () => true,
      () => false,
    );
    this.store.set({ saved });
  }

  private summary(): SavedCheck {
    const { delay, recogniseMs, check } = this.store.value;
    const { input, noiseDb } = this.guitar.store.value;
    return {
      input: input.label,
      sampleRate: this.guitar.audio?.sampleRate ?? 0,
      browser: navigator.userAgent,
      noiseDb,
      delay: typeof delay === "string" ? null : delay,
      recogniseMs,
      results: Object.values(check.results),
    };
  }
}

/** Such as "20261222-153000", in local time. */
function sessionId(now: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  const day = `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}`;
  return `${day}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
}
