// The rules of Echo it: which phrases to play, and how what you played compares.
// Pure functions over a plain run, so the page only draws it.

import type { Attempt, Memory } from "./review";

export interface Level {
  name: string;
  notes: number;
  /** Notes used, in semitones above the root. */
  steps: number[];
}

/** A3. One octave up from here fits under the hand between frets 5 and 8. */
export const ROOT = 57;
export const PHRASES = 10;
/** Right first time in this many phrases of a run, and the next level opens. */
const PASS = 8;

const CHORD = [0, 3, 7, 12];
const PENTATONIC = [0, 3, 5, 7, 10, 12];
const MINOR = [0, 2, 3, 5, 7, 8, 10, 12];

export const LEVELS: Level[] = [
  { name: "2 notes from the A minor chord", notes: 2, steps: CHORD },
  { name: "3 notes from the A minor chord", notes: 3, steps: CHORD },
  { name: "3 notes from A minor pentatonic", notes: 3, steps: PENTATONIC },
  { name: "4 notes from A minor pentatonic", notes: 4, steps: PENTATONIC },
  { name: "4 notes from the full A minor scale", notes: 4, steps: MINOR },
  { name: "6 notes from A minor pentatonic", notes: 6, steps: PENTATONIC },
];

const DEGREES = ["1", "♭2", "2", "♭3", "3", "4", "♭5", "5", "♭6", "6", "♭7", "7"];

/** Such as "♭3": a note's place in the key, whatever the octave. */
export function degreeOf(midi: number): string {
  return DEGREES[(((midi - ROOT) % 12) + 12) % 12] ?? "";
}

export type Phase = "playing" | "listening" | "right" | "wrong";

export interface EchoRun {
  level: number;
  phrases: number[][];
  at: number;
  phase: Phase;
  /** What you've played of this phrase, moved to the octave the app played it in. */
  played: number[];
  /** How far you are from the app's octave, in semitones. Set by your first note. */
  shift: number;
  /** Whether each phrase was right first time. */
  results: boolean[];
}

/**
 * A phrase to copy. Early ones start on the root. Moves are to nearby notes of the scale, as in
 * most tunes, and `focus` notes (missed before) are put in when they fit the level.
 */
export function makePhrase(level: Level, focus: number[], random: () => number): number[] {
  const { steps, notes } = level;
  const first = notes <= 3 ? 0 : Math.floor(random() * steps.length);
  const path = [first];
  while (path.length < notes) {
    path.push(nextStep(path.at(-1) ?? 0, steps, focus, random));
  }
  return path.map((index) => ROOT + (steps[index] ?? 0));
}

const REACH = 3;
const FOCUS_WEIGHT = 3;

function nextStep(from: number, steps: number[], focus: number[], random: () => number): number {
  const near = steps
    .map((step, index) => ({ step, index }))
    .filter(({ index }) => index !== from && Math.abs(index - from) <= REACH);
  const weighted = near.flatMap((each) =>
    Array<typeof each>(focus.includes(each.step % 12) ? FOCUS_WEIGHT : 1).fill(each),
  );
  return weighted[Math.floor(random() * weighted.length)]?.index ?? 0;
}

export function startEcho(level: number, focus: number[], random = Math.random): EchoRun {
  const rules = LEVELS[level] ?? LEVELS[0];
  const phrases: number[][] = [];
  while (rules !== undefined && phrases.length < PHRASES) {
    const phrase = makePhrase(rules, focus, random);
    // The same phrase twice in a row would be answered from memory.
    if (String(phrase) !== String(phrases.at(-1))) {
      phrases.push(phrase);
    }
  }
  return { level, phrases, at: 0, phase: "playing", played: [], shift: 0, results: [] };
}

export function phraseOf(run: EchoRun): number[] {
  return run.phrases[run.at] ?? [];
}

/** Your turn: after the phrase has played, or to try again. */
export function listen(run: EchoRun): EchoRun {
  return { ...run, phase: "listening", played: [], shift: 0 };
}

/** Takes the next note you played, and compares once there are as many as in the phrase. */
export function hearEcho(run: EchoRun, midi: number): EchoRun {
  if (run.phase !== "listening") {
    return run;
  }
  const phrase = phraseOf(run);
  const shift = run.played.length > 0 ? run.shift : octaveShift(phrase, midi);
  const played = [...run.played, midi - shift];
  if (played.length < phrase.length) {
    return { ...run, played, shift };
  }
  const right = played.every((note, i) => note === phrase[i]);
  const results = run.results.length > run.at ? run.results : [...run.results, right];
  return { ...run, played, phase: right ? "right" : "wrong", results };
}

/** Playing the whole phrase an octave away is fine, if the first note is the right one. */
function octaveShift(phrase: number[], first: number): number {
  const away = first - (phrase[0] ?? first);
  return away % 12 === 0 ? away : 0;
}

export function nextPhrase(run: EchoRun): EchoRun {
  const results = run.results.length > run.at ? run.results : [...run.results, false];
  return { ...run, at: run.at + 1, phase: "playing", played: [], shift: 0, results };
}

/** For when you did play it and the app misheard. */
export function countAsRight(run: EchoRun): EchoRun {
  const results = [...run.results.slice(0, run.at), true];
  return { ...run, phase: "right", played: phraseOf(run), results };
}

export function isEchoOver(run: EchoRun): boolean {
  return run.at >= run.phrases.length;
}

/** The place of the first note that differs, or -1. */
export function firstWrong({ played }: EchoRun, phrase: number[]): number {
  return played.findIndex((note, i) => note !== phrase[i]);
}

export function phraseItem(level: number): string {
  return `phrase:minor:${level + 1}`;
}

/** A note of the key as something to remember by ear, such as "sound:minor:3" for ♭3. */
export function soundItem(midi: number): string {
  return `sound:minor:${(midi - ROOT) % 12}`;
}

/** The notes to work on more: those missed when last heard, in semitones above the root. */
export function weakSounds(memories: Map<string, Memory>): number[] {
  return [...memories]
    .filter(([item, { streak }]) => item.startsWith("sound:minor:") && streak === 0)
    .map(([item]) => Number(item.split(":")[2]));
}

/** The level to practise: one past the highest passed. */
export function levelFrom(attempts: Attempt[]): number {
  const latest = new Map(attempts.map((attempt) => [attempt.id, attempt]));
  const right = new Map<string, number>();
  for (const { id, item, right: ok } of latest.values()) {
    if (item.startsWith("phrase:minor:")) {
      const run = `${id.replace(/-\d+$/, "")} ${item.split(":")[2]}`;
      right.set(run, (right.get(run) ?? 0) + Number(ok));
    }
  }
  const passed = [...right].filter(([, count]) => count >= PASS);
  const highest = Math.max(0, ...passed.map(([run]) => Number(run.split(" ")[1])));
  return Math.min(highest, LEVELS.length - 1);
}
