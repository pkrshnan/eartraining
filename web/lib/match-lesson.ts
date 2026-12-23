// Lesson 1: hunt for a note by ear, told only whether to go higher or lower.

import { finish, type Lesson, type LessonRun, type Question } from "./lesson";
import { fullName, midiAt, noteName, STRINGS } from "./notes";

export const MATCH_QUESTIONS = 10;
/** Finding it within this many tries counts. Chance alone would need more. */
const MAX_TRIES = 4;
const HIGHEST_FRET = 10;
/** Low strings first: E, A and D, where chord roots and riffs are. */
const LEVEL_STRINGS = [
  [5, 4, 3],
  [5, 4, 3, 2, 1, 0],
];
const NEAR_FRETS = 2;

export const matchLesson: Lesson = {
  id: "match",
  title: "Find one note",
  levels: ["The three low strings", "Every string"],
  settleMs: 400,
  replays: true,
  answeredMs: 2200,
  questions: (level, _, random) => {
    const strings = LEVEL_STRINGS[level] ?? [];
    return Array.from({ length: MATCH_QUESTIONS }, (_unused, i) => {
      const string = strings[i % strings.length] ?? 0;
      const target = midiAt({ string, fret: Math.floor(random() * (HIGHEST_FRET + 1)) });
      return { key: { root: target, mode: "minor" }, target, string, loop: [] };
    });
  },
  sound: (_, { target }) => ({ notes: [{ midi: target, at: 0, seconds: 1.6 }], turn: 0.3 }),
  hear: (run, { target }, midi) =>
    midi === target
      ? finish(run, run.tried.length < MAX_TRIES)
      : { ...run, tried: [...run.tried, midi] },
  words,
  mark: (run, { string, target }, position) => {
    const midi = midiAt(position);
    const text = noteName(midi);
    if (position.string !== string) {
      return { kind: "none", text };
    }
    if (midi === target && (run.done || run.shown)) {
      return { kind: run.done ? "right" : "here", text };
    }
    return { kind: run.tried.includes(midi) ? "wrong" : "none", text };
  },
};

function words(run: LessonRun, { string, target }: Question): { big: string; small: string } {
  const name = STRINGS[string ?? 0]?.name ?? "";
  const open = STRINGS[string ?? 0]?.open ?? 0;
  const last = run.tried.at(-1);
  if (run.done) {
    const tries = run.tried.length + 1;
    const fret = target === open ? "the open string" : `fret ${target - open}`;
    const big = `${noteName(target)}, ${fret} on the ${name} string.`.replace(
      /, the open string on the (.+)\.$/,
      ", the open $1.",
    );
    return { big, small: tries === 1 ? "Found first time." : `Found in ${tries} tries.` };
  }
  const place = `On the ${name} string`;
  if (last === undefined) {
    return {
      big: "Find the note you hear.",
      small: `${place}. Hum it, then slide until it matches.`,
    };
  }
  return { big: direction(target - last), small: `${place}. You played ${fullName(last)}.` };
}

function direction(frets: number): string {
  const way = frets > 0 ? "higher" : "lower";
  if (frets % 12 === 0) {
    return `Right note, but an octave ${way}.`;
  }
  return Math.abs(frets) <= NEAR_FRETS ? `Close. A little ${way}.` : `Go ${way}.`;
}
