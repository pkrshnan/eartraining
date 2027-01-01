import type { TimedNote } from "../audio/player";
import type { Key } from "./keys";
import type { Mark } from "./mark";
import type { Position } from "./notes";
import type { Attempt, Memory } from "./review";

export interface Question {
  key: Key;
  target: number;
  string: number | null;
  loop: number[][];
}

export interface LessonRun {
  level: number;
  questions: Question[];
  at: number;
  tried: number[];
  part: number;
  wrong: number | null;
  shown: boolean;
  done: boolean;
  results: boolean[];
}

export interface Lesson {
  id: string;
  title: string;
  levels: string[];
  questions: (level: number, memories: Map<string, Memory>, random: () => number) => Question[];
  sound: (run: LessonRun, question: Question) => { notes: TimedNote[]; turn: number };
  after?: (question: Question) => TimedNote[];
  settleMs: number;
  replays: boolean;
  answeredMs: number;
  hear: (run: LessonRun, question: Question, midi: number) => LessonRun;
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

export function judge(run: LessonRun, right: boolean): LessonRun {
  return run.results.length > run.at ? run : { ...run, results: [...run.results, right] };
}

export function finish(run: LessonRun, right: boolean): LessonRun {
  return { ...judge(run, right && !run.shown), done: true };
}

export function reveal(run: LessonRun): LessonRun {
  return run.done ? run : { ...judge(run, false), shown: true };
}

export function nextQuestion(run: LessonRun): LessonRun {
  return { ...judge(run, false), at: run.at + 1, ...FRESH };
}

export function allow(run: LessonRun): LessonRun {
  return { ...run, done: true, results: [...run.results.slice(0, run.at), true] };
}

const PASS = 0.8;

export function lessonItem(id: string, level: number): string {
  return `ear:${id}:${level + 1}`;
}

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
