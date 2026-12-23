// Lesson 2: find the key of a loop. First its home note, then whether it is major or minor.

import type { TimedNote } from "../audio/player";
import { isInKey, keyName, type Mode, nameIn, randomKey, stepOf } from "./keys";
import { finish, judge, type Lesson, type LessonRun, type Question } from "./lesson";
import { midiAt, type Position } from "./notes";

export const KEY_QUESTIONS = 5;
/** Playing a note this many times in a row makes it your answer. Until then you're exploring. */
const TIMES = 3;
const CHORD_SECONDS = 1.6;
const REPEATS = 10;

const MAJOR = [0, 4, 7];
const MINOR = [0, 3, 7];
const chord = (root: number, shape: number[]) => [root - 12, ...shape.map((step) => root + step)];

/** Four chords that come to rest at home. The first of each level start there too. */
const LOOPS: Record<Mode, number[][][][]> = {
  minor: [
    [
      [chord(0, MINOR), chord(-4, MAJOR), chord(-2, MAJOR), chord(0, MINOR)],
      [chord(0, MINOR), chord(5, MINOR), chord(-5, MINOR), chord(0, MINOR)],
    ],
    [
      [chord(-4, MAJOR), chord(-2, MAJOR), chord(0, MINOR), chord(0, MINOR)],
      [chord(5, MINOR), chord(-2, MAJOR), chord(0, MINOR), chord(0, MINOR)],
    ],
  ],
  major: [
    [
      [chord(0, MAJOR), chord(5, MAJOR), chord(-5, MAJOR), chord(0, MAJOR)],
      [chord(0, MAJOR), chord(-3, MINOR), chord(-5, MAJOR), chord(0, MAJOR)],
    ],
    [
      [chord(5, MAJOR), chord(-5, MAJOR), chord(0, MAJOR), chord(0, MAJOR)],
      [chord(2, MINOR), chord(-5, MAJOR), chord(0, MAJOR), chord(0, MAJOR)],
    ],
  ],
};

export const keyLesson: Lesson = {
  id: "key",
  title: "Find the key",
  levels: ["Loops that start at home", "Loops that start somewhere else"],
  settleMs: 0,
  replays: false,
  answeredMs: 5000,
  questions: (level, _, random) => {
    const questions: Question[] = [];
    while (questions.length < KEY_QUESTIONS) {
      const key = randomKey(random);
      if (key.root !== questions.at(-1)?.key.root) {
        const loops = LOOPS[key.mode][level] ?? [];
        const loop = loops[Math.floor(random() * loops.length)] ?? [];
        questions.push({ key, target: key.root, string: null, loop });
      }
    }
    return questions;
  },
  sound: (_, { key, loop }) => ({ notes: loopNotes(key.root, loop), turn: 0 }),
  hear,
  words,
  mark,
};

function loopNotes(root: number, loop: number[][]): TimedNote[] {
  const chords = Array.from({ length: REPEATS }, () => loop).flat();
  return chords.flatMap((steps, i) =>
    steps.map((step, n) => ({
      midi: root + step,
      at: i * CHORD_SECONDS + n * 0.02,
      seconds: CHORD_SECONDS,
    })),
  );
}

function hear(run: LessonRun, question: Question, midi: number): LessonRun {
  const tried = [...run.tried, midi];
  const step = stepOf(midi, question.key);
  const latest = tried.slice(-TIMES);
  const settled =
    latest.length === TIMES && latest.every((each) => stepOf(each, question.key) === step);
  if (!settled) {
    return { ...run, tried };
  }
  const answered = { ...run, tried: [] };
  if (run.part === 0) {
    return step === 0
      ? { ...answered, part: 1, wrong: null, shown: false }
      : { ...judge(answered, false), wrong: midi };
  }
  if (step === thirdOf(question)) {
    return finish(answered, true);
  }
  // Still playing home isn't an answer about the third.
  return step === 0 ? answered : { ...judge(answered, false), wrong: midi };
}

function thirdOf({ key }: Question): number {
  return key.mode === "minor" ? 3 : 4;
}

function words(run: LessonRun, question: Question): { big: string; small: string } {
  const { key } = question;
  const home = nameIn(key, key.root);
  const third = nameIn(key, key.root + thirdOf(question));
  if (run.done) {
    const small = `${home} is home, and ${third}, ${thirdOf(question)} frets up, makes it ${key.mode}.`;
    return { big: `${keyName(key)}.`, small };
  }
  if (run.part === 0) {
    const small = run.shown
      ? `Home is ${home}. Play it three times and hear it settle.`
      : "Try notes while it plays. Play your answer three times in a row.";
    return { big: homeLine(run, question), small: `${small}${countLine(run, question)}` };
  }
  const small = run.shown
    ? `It's ${key.mode}. Play ${third} three times.`
    : `Try 3 frets above ${home}, then 4. Play the one that fits three times.`;
  const big =
    run.wrong === null ? `Home is ${home}. Major or minor?` : thirdLine(run.wrong, question);
  return { big, small: `${small}${countLine(run, question)}` };
}

function homeLine({ wrong }: LessonRun, { key }: Question): string {
  if (wrong === null) {
    return "Which note feels like home?";
  }
  return isInKey(wrong, key)
    ? `${nameIn(key, wrong)} fits this key, but it isn't home.`
    : `${nameIn(key, wrong)} isn't in this key.`;
}

function thirdLine(wrong: number, question: Question): string {
  const step = stepOf(wrong, question.key);
  const other = step === 3 || step === 4;
  return other
    ? `It isn't ${step === 3 ? "minor" : "major"}. Try the other one.`
    : `${nameIn(question.key, wrong)} is ${step} frets above home.`;
}

/** Such as " D, twice." while you're part of the way to an answer. */
function countLine({ tried }: LessonRun, { key }: Question): string {
  const last = tried.at(-1);
  if (last === undefined) {
    return "";
  }
  const same = tried.at(-2);
  const twice = same !== undefined && stepOf(same, key) === stepOf(last, key);
  return ` ${nameIn(key, last)}, ${twice ? "twice" : "once"}.`;
}

/** Home shows once it's found, and the whole key once the question is answered. */
function mark(run: LessonRun, { key }: Question, position: Position) {
  const midi = midiAt(position);
  const text = nameIn(key, midi);
  const step = stepOf(midi, key);
  const homeKnown = run.part === 1 || run.shown;
  if (step === 0 && homeKnown) {
    return { kind: "here", text } as const;
  }
  return { kind: run.done && isInKey(midi, key) ? "octave" : "none", text } as const;
}
