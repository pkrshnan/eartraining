// Runs Find it on the shared guitar input: times each answer, saves it and moves on.

import {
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
import type { PracticeLog } from "./practice-log";
import { type Attempt, type Memory, remember, sessionAt } from "./review";
import { Store } from "./store";

export interface FindView {
  run: Run | null;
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
  readonly store = new Store<FindView>({ run: null });

  private id = "";
  private session = 1;
  private startedAt = 0;
  /** Where the prompt appeared on the audio clock, or null until sound arrives after it. */
  private askedAt: number | null = null;
  private moving: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly guitar: Guitar,
    readonly log: PracticeLog,
  ) {}

  begin(kind: RunKind): void {
    const { due, next } = progressOf(this.log.store.value.attempts ?? []);
    const prompts = { test: testPrompts, review: () => due, new: () => newPrompts(next ?? 0) };
    this.startedAt = Date.now();
    this.id = `find-${this.startedAt}`;
    this.session = this.log.session();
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
    if (answer !== undefined) {
      const { prompt, right, seconds } = answer;
      const id = `${this.id}-${index}`;
      this.log.add({ id, item: itemOf(prompt), session: this.session, right, seconds });
    }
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
