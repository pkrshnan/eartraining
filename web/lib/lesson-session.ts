import { Player } from "../audio/player";
import type { Guitar, Sound } from "./guitar";
import {
  allow,
  isLessonOver,
  type Lesson,
  type LessonRun,
  lessonItem,
  nextQuestion,
  type Question,
  questionOf,
  reveal,
  startLesson,
} from "./lesson";
import type { PracticeLog } from "./practice-log";
import { remember } from "./review";
import { Store } from "./store";

const REPLAY_AFTER_MS = 900;

export interface LessonView {
  lesson: Lesson | null;
  run: LessonRun | null;
}

export class LessonSession {
  readonly store = new Store<LessonView>({ lesson: null, run: null });

  private readonly player = new Player();
  private id = "";
  private session = 1;
  private listenFrom = Number.POSITIVE_INFINITY;
  private waiting: ReturnType<typeof setTimeout> | undefined;
  private settling: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly guitar: Guitar,
    readonly log: PracticeLog,
  ) {}

  begin(lesson: Lesson, level: number): void {
    const memories = remember(this.log.store.value.attempts ?? []);
    this.id = `lesson-${Date.now()}`;
    this.session = this.log.session();
    const questions = lesson.questions(level, memories, Math.random);
    this.store.set({ lesson, run: startLesson(level, questions) });
  }

  stop(): void {
    this.quiet();
    this.store.set({ lesson: null, run: null });
  }

  start(): () => void {
    this.play();
    const stopListening = this.guitar.listen((sound) => this.take(sound));
    return () => {
      this.quiet();
      stopListening();
    };
  }

  play(again = false): void {
    const { audio } = this.guitar;
    const now = this.current();
    if (audio === null || now === null) {
      return;
    }
    const { notes, turn } = now.lesson.sound(now.run, now.question);
    const start = this.player.play(audio, notes);
    if (!again) {
      this.listenFrom = (start + turn) * audio.sampleRate;
    }
  }

  reveal(): void {
    this.change(reveal);
  }

  allow(): void {
    this.change(allow);
  }

  next(): void {
    const now = this.current();
    if (now !== null && !now.run.done) {
      this.save(now.lesson, nextQuestion(now.run), now.question);
    }
    this.moveOn();
  }

  private take({ heard }: Sound): void {
    const now = this.current();
    if (heard === null || now === null || now.run.done || heard.pickedAt < this.listenFrom) {
      return;
    }
    clearTimeout(this.settling);
    const answer = () => this.answer(heard.midi);
    if (now.lesson.settleMs === 0) {
      answer();
    } else {
      this.settling = setTimeout(answer, now.lesson.settleMs);
    }
  }

  private answer(midi: number): void {
    const now = this.current();
    if (now === null || now.run.done) {
      return;
    }
    this.change((run) => now.lesson.hear(run, now.question, midi));
    if (now.lesson.replays && this.store.value.run?.done === false) {
      clearTimeout(this.waiting);
      this.waiting = setTimeout(() => this.play(true), REPLAY_AFTER_MS);
    }
  }

  private change(step: (run: LessonRun) => LessonRun): void {
    const now = this.current();
    const { audio } = this.guitar;
    if (now === null) {
      return;
    }
    const run = step(now.run);
    this.store.set({ run });
    if (now.run.done || !run.done) {
      return;
    }
    clearTimeout(this.waiting);
    clearTimeout(this.settling);
    this.save(now.lesson, run, now.question);
    if (now.lesson.after !== undefined && audio !== null) {
      this.player.play(audio, now.lesson.after(now.question));
    }
    this.waiting = setTimeout(() => this.moveOn(), now.lesson.answeredMs);
  }

  private moveOn(): void {
    const { run } = this.store.value;
    this.quiet();
    if (run !== null) {
      this.store.set({ run: nextQuestion(run) });
      this.play();
    }
  }

  private save(lesson: Lesson, run: LessonRun, question: Question): void {
    const index = run.results.length - 1;
    const right = run.results[index] ?? false;
    const id = `${this.id}-${index}`;
    const { session } = this;
    this.log.add({ id, item: lessonItem(lesson.id, run.level), session, right, seconds: null });
    for (const item of lesson.sounds?.(question) ?? []) {
      this.log.add({ id: `${id}-${item}`, item, session, right, seconds: null });
    }
  }

  private current(): { lesson: Lesson; run: LessonRun; question: Question } | null {
    const { lesson, run } = this.store.value;
    const question = run === null ? null : questionOf(run);
    return lesson === null || run === null || question === null ? null : { lesson, run, question };
  }

  private quiet(): void {
    clearTimeout(this.waiting);
    clearTimeout(this.settling);
    this.player.stop();
  }
}

export function isLessonRunning({ run }: LessonView): boolean {
  return run !== null && !isLessonOver(run);
}
