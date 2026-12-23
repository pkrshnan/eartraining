// What the first ear lessons share. Each asks a run of questions you answer on the guitar; the
// lesson says what to play, what counts as right, and what to tell you.

import type { TimedNote } from "../audio/player";
import type { Mark } from "../components/neck";
import type { Key } from "./keys";
import type { Position } from "./notes";
import type { Attempt, Memory } from "./review";

export interface Question {
  key: Key;
  /** The note to find: the one played, or home. */
  target: number;
  /** The string to use, when the lesson asks for one. */
  string: number | null;
  /** The chords of a loop, as semitones above home, with the lowest first. */
  loop: number[][];
}

export interface LessonRun {
  level: number;
  questions: Question[];
  at: number;
  /** Notes tried for this question. */
  tried: number[];
  /** Some questions have two parts, such as home and then major or minor. */
  part: number;
  /** The last wrong answer, for lessons where not every note is an answer. */
  wrong: number | null;
  shown: boolean;
  done: boolean;
  /** Whether each question was answered well enough to count. */
  results: boolean[];
}

export interface Lesson {
  id: string;
  title: string;
  levels: string[];
  questions: (level: number, memories: Map<string, Memory>, random: () => number) => Question[];
  /** What the app plays for the question, and when in seconds your turn starts. */
  sound: (run: LessonRun, question: Question) => { notes: TimedNote[]; turn: number };
  /** What it plays once the question is answered, if anything. */
  after?: (question: Question) => TimedNote[];
  /** How long a note must stand before it counts, so sliding past others isn't an answer. */
  settleMs: number;
  /** Whether to play the question again after a wrong answer. */
  replays: boolean;
  answeredMs: number;
  hear: (run: LessonRun, question: Question, midi: number) => LessonRun;
  /** What to remember about a question besides the lesson itself. */
  sounds?: (question: Question) => string[];
  words: (run: LessonRun, question: Question) => { big: string; small: string };
  mark: (run: LessonRun, question: Question, position: Position) => { kind: Mark; text: string };
}

export function startLesson(level: number, questions: Question[]): LessonRun {
  return { level, questions, at: 0, ...FRESH, results: [] };
}

const FRESH = { tried: [], part: 0, wrong: null, shown: false, done: false };

export function questionOf(run: LessonRun): Question | null {
  return run.questions[run.at] ?? null;
}

export function isLessonOver(run: LessonRun): boolean {
  return run.at >= run.questions.length;
}

/** Records how the question went. Only the first verdict on each question counts. */
export function judge(run: LessonRun, right: boolean): LessonRun {
  return run.results.length > run.at ? run : { ...run, results: [...run.results, right] };
}

export function finish(run: LessonRun, right: boolean): LessonRun {
  return { ...judge(run, right && !run.shown), done: true };
}

/** Shows the answer. The question counts as missed, and playing the answer moves on. */
export function reveal(run: LessonRun): LessonRun {
  return run.done ? run : { ...judge(run, false), shown: true };
}

export function nextQuestion(run: LessonRun): LessonRun {
  return { ...judge(run, false), at: run.at + 1, ...FRESH };
}

/** For when you did play it and the app misheard. */
export function allow(run: LessonRun): LessonRun {
  return { ...run, done: true, results: [...run.results.slice(0, run.at), true] };
}

/** The share of a run that must be right to open the next level. */
const PASS = 0.8;

export function lessonItem(id: string, level: number): string {
  return `ear:${id}:${level + 1}`;
}

/** How many levels have been passed. `prefix` is the item without its level, such as "ear:key:". */
export function levelsPassed(attempts: Attempt[], prefix: string, runLength: number): number {
  const latest = new Map(attempts.map((attempt) => [attempt.id, attempt]));
  const right = new Map<string, number>();
  for (const { id, item, right: ok } of latest.values()) {
    if (item.startsWith(prefix)) {
      const run = `${id.replace(/-\d+$/, "")} ${item.slice(prefix.length)}`;
      right.set(run, (right.get(run) ?? 0) + Number(ok));
    }
  }
  const passed = [...right].filter(([, count]) => count >= PASS * runLength);
  return Math.max(0, ...passed.map(([run]) => Number(run.split(" ")[1])));
}
