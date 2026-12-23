// Runs Find it on the shared guitar input: times each answer, saves it and moves on.

import { loadAttempts, saveAttempt } from "../api";
import {
  type Answer,
  advance,
  hearNote,
  isAnswered,
  isOver,
  itemOf,
  newPrompts,
  nextPitch,
  overrule,
  type Prompt,
  type Run,
  type RunKind,
  reviewPrompts,
  show,
  skip,
  startRun,
  testPrompts,
} from "./find";
import type { Guitar, Sound } from "./guitar";
import { type Attempt, type Memory, remember, sessionAt } from "./review";
import { Store } from "./store";

export interface FindView {
  /** Every attempt so far, or null until they have loaded. */
  attempts: Attempt[] | null;
  run: Run | null;
  problem: string | null;
}

export interface Progress {
  memories: Map<string, Memory>;
  due: Prompt[];
  /** The next note to learn, or null when every note has been tried. */
  next: number | null;
}

const ANSWER_SHOWN_MS = 1400;
const REVIEW_LIMIT_MS = 5 * 60_000;

export class FindSession {
  readonly store = new Store<FindView>({ attempts: null, run: null, problem: null });

  private id = "";
  private session = 1;
  private startedAt = 0;
  /** Where the prompt appeared on the audio clock, or null until sound arrives after it. */
  private askedAt: number | null = null;
  private moving: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly guitar: Guitar) {}

  async load(): Promise<void> {
    try {
      this.store.set({ attempts: await loadAttempts(), problem: null });
    } catch {
      const problem = "Your progress couldn't be loaded. Check that the app is still running.";
      this.store.set({ problem });
    }
  }

  begin(kind: RunKind): void {
    const { attempts } = this.store.value;
    if (attempts === null) {
      return;
    }
    const { due, next } = progressOf(attempts);
    const prompts = { test: testPrompts, review: () => due, new: () => newPrompts(next ?? 0) };
    const now = new Date();
    this.id = `find-${now.getTime()}`;
    this.session = sessionAt(attempts, now);
    this.startedAt = now.getTime();
    this.askedAt = null;
    this.store.set({ run: startRun(kind, prompts[kind]()) });
  }

  stop(): void {
    clearTimeout(this.moving);
    this.store.set({ run: null });
  }

  /** Listens until the returned function is called. */
  listen(): () => void {
    this.askedAt = null;
    return this.guitar.listen((sound) => this.take(sound));
  }

  show(): void {
    this.change(show);
  }

  skip(): void {
    this.change(skip);
  }

  overrule(): void {
    const { run } = this.store.value;
    if (run === null) {
      return;
    }
    const changed = overrule(run);
    this.store.set({ run: changed });
    this.save(changed);
  }

  private take({ chunk, heard, audio }: Sound): void {
    this.askedAt ??= chunk.at + chunk.samples.length;
    // A string picked before the prompt appeared isn't an answer to it.
    if (heard !== null && heard.pickedAt >= this.askedAt) {
      const seconds = (heard.pickedAt - this.askedAt) / audio.sampleRate;
      this.change((run) => hearNote(run, heard.midi, seconds));
    }
  }

  private change(step: (run: Run) => Run): void {
    const { run } = this.store.value;
    if (run === null) {
      return;
    }
    const changed = step(run);
    this.store.set({ run: changed });
    if (!isAnswered(run) && isAnswered(changed)) {
      this.save(changed);
      this.moving = setTimeout(() => this.moveOn(), ANSWER_SHOWN_MS);
    }
  }

  private moveOn(): void {
    const { run } = this.store.value;
    if (run === null) {
      return;
    }
    const moved = advance(run);
    const late = run.kind === "review" && Date.now() - this.startedAt > REVIEW_LIMIT_MS;
    // What doesn't fit is still due, so it comes back next time.
    this.store.set({ run: late ? { ...moved, prompts: moved.prompts.slice(0, moved.at) } : moved });
    this.askedAt = null;
  }

  /** Saves the last answer. After overruling, this replaces it. */
  private save(run: Run): void {
    const index = run.answers.length - 1;
    const answer = run.answers[index];
    if (answer === undefined || this.store.value.attempts === null) {
      return;
    }
    const attempt = this.attemptFor(answer, index);
    this.store.set({ attempts: [...this.store.value.attempts, attempt] });
    saveAttempt(attempt).then(
      () => this.store.set({ problem: null }),
      () => this.store.set({ problem: "That answer wasn't saved. Is the app still running?" }),
    );
  }

  private attemptFor({ prompt, right, seconds }: Answer, index: number): Attempt {
    const at = new Date().toISOString();
    const id = `${this.id}-${index}`;
    return { id, item: itemOf(prompt), session: this.session, at, right, seconds };
  }
}

export function progressOf(attempts: Attempt[], now = new Date()): Progress {
  const memories = remember(attempts);
  const due = reviewPrompts(memories, sessionAt(attempts, now));
  return { memories, due, next: nextPitch(memories) };
}

export function isRunning(view: FindView): boolean {
  return view.run !== null && !isOver(view.run);
}
