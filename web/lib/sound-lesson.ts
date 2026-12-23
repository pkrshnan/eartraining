// Lesson 3: hear a note against home and know its number, from how it feels.

import type { TimedNote } from "../audio/player";
import {
  degreeOf,
  feelOf,
  homeChord,
  isInReach,
  type Key,
  keyName,
  type Mode,
  nameIn,
  randomKey,
  SCALES,
  stepOf,
} from "./keys";
import { finish, type Lesson, type LessonRun, type Question } from "./lesson";
import { midiAt } from "./notes";
import { soundItem, weakSounds } from "./sounds";

export const SOUND_QUESTIONS = 10;
const CHORD_SECONDS = 1.3;
const FOCUS_WEIGHT = 3;

/** The numbers used at each level: the chord, the pentatonic, then the whole key. */
const LEVEL_STEPS: Record<Mode, number[][]> = {
  minor: [[0, 3, 7], [0, 3, 5, 7, 10], SCALES.minor],
  major: [[0, 4, 7], [0, 2, 4, 7, 9], SCALES.major],
};

export const soundLesson: Lesson = {
  id: "sounds",
  title: "Hear notes in a key",
  levels: ["1, 3 and 5", "Five notes: the pentatonic", "All seven notes"],
  settleMs: 250,
  replays: true,
  answeredMs: 3600,
  questions: (level, memories, random) => {
    const key = randomKey(random);
    const steps = LEVEL_STEPS[key.mode][level] ?? [];
    const weak = weakSounds(memories, key.mode);
    const pool = steps.flatMap((step) =>
      Array<number>(weak.includes(step) ? FOCUS_WEIGHT : 1).fill(step),
    );
    const questions: Question[] = [];
    while (questions.length < SOUND_QUESTIONS) {
      const target = key.root + (pool[Math.floor(random() * pool.length)] ?? 0);
      if (target !== questions.at(-1)?.target) {
        questions.push({ key, target, string: null, loop: [] });
      }
    }
    return questions;
  },
  sound: (_, { key, target }) => ({
    notes: [
      ...homeChord(key, CHORD_SECONDS),
      { midi: target, at: CHORD_SECONDS + 0.1, seconds: 1.6 },
    ],
    turn: CHORD_SECONDS + 0.4,
  }),
  after: resolve,
  hear: (run, { key, target }, midi) =>
    stepOf(midi, key) === stepOf(target, key)
      ? finish(run, run.tried.length === 0)
      : { ...run, tried: [...run.tried, midi] },
  sounds: ({ key, target }) => [soundItem(target, key)],
  words,
  mark: (run, { key, target }, position) => {
    const midi = midiAt(position);
    const text = degreeOf(midi, key);
    const steps = LEVEL_STEPS[key.mode][run.level] ?? [];
    if (!(isInReach(position, key) && steps.includes(stepOf(midi, key)))) {
      return { kind: "none", text };
    }
    if (stepOf(midi, key) === stepOf(target, key) && (run.done || run.shown)) {
      return { kind: run.done ? "right" : "here", text };
    }
    const last = run.tried.at(-1);
    const wrong = !run.done && last !== undefined && stepOf(last, key) === stepOf(midi, key);
    return { kind: wrong ? "wrong" : "octave", text };
  },
};

/** The note again, then home, so you hear where it wanted to go. */
function resolve({ key, target }: Question): TimedNote[] {
  const home = stepOf(target, key) > 7 ? key.root + 12 : key.root;
  return [
    { midi: target, at: 0.5, seconds: 0.8 },
    { midi: home, at: 1.3, seconds: 1.6 },
  ];
}

function words(run: LessonRun, { key, target }: Question): { big: string; small: string } {
  const last = run.tried.at(-1);
  const answer = `${degreeOf(target, key)}, which is ${nameIn(key, target)} in ${keyName(key)}.`;
  if (run.done) {
    return { big: answer, small: feelOf(target, key) };
  }
  if (run.shown) {
    return { big: answer, small: "Play it to move on." };
  }
  if (last === undefined) {
    const small = `${keyName(key)}. Find its number on the neck and play it, in any octave.`;
    return { big: "Which number is it?", small };
  }
  return { big: wrongLine(last, target, key), small: "Compare it with home, then try again." };
}

function wrongLine(played: number, target: number, key: Key): string {
  const way = stepOf(target, key) > stepOf(played, key) ? "higher" : "lower";
  return `You played ${degreeOf(played, key)}. It's ${way}.`;
}
