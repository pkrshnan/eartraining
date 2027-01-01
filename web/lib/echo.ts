import { type Key, stepOf } from "./keys";

export interface Level {
  name: string;
  notes: number;
  steps: number[];
}

export const PHRASES = 10;
const CHORD = [0, 3, 7, 12];
const PENTATONIC = [0, 3, 5, 7, 10, 12];
const MINOR = [0, 2, 3, 5, 7, 8, 10, 12];

export const LEVELS: Level[] = [
  { name: "2 notes from the minor chord", notes: 2, steps: CHORD },
  { name: "3 notes from the minor chord", notes: 3, steps: CHORD },
  { name: "3 notes from the minor pentatonic", notes: 3, steps: PENTATONIC },
  { name: "4 notes from the minor pentatonic", notes: 4, steps: PENTATONIC },
  { name: "4 notes from the full minor scale", notes: 4, steps: MINOR },
  { name: "6 notes from the minor pentatonic", notes: 6, steps: PENTATONIC },
];

export type Phase = "home" | "playing" | "listening" | "right" | "wrong";

export interface EchoRun {
  level: number;
  key: Key;
  notHome: number | null;
  phrases: number[][];
  at: number;
  phase: Phase;
  played: number[];
  shift: number;
  results: boolean[];
}

export function makePhrase(
  level: Level,
  root: number,
  focus: number[],
  random: () => number,
): number[] {
  const { steps, notes } = level;
  const first = notes <= 3 ? 0 : Math.floor(random() * steps.length);
  const path = [first];
  while (path.length < notes) {
    path.push(nextStep(path.at(-1) ?? 0, steps, focus, random));
  }
  return path.map((index) => root + (steps[index] ?? 0));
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

export function startEcho(level: number, key: Key, focus: number[], random: () => number): EchoRun {
  const rules = LEVELS[level] ?? LEVELS[0];
  const phrases: number[][] = [];
  while (rules !== undefined && phrases.length < PHRASES) {
    const phrase = makePhrase(rules, key.root, focus, random);
    if (String(phrase) !== String(phrases.at(-1))) {
      phrases.push(phrase);
    }
  }
  return {
    level,
    key,
    notHome: null,
    phrases,
    at: 0,
    phase: "home",
    played: [],
    shift: 0,
    results: [],
  };
}

export function phraseOf(run: EchoRun): number[] {
  return run.phrases[run.at] ?? [];
}

export function listen(run: EchoRun): EchoRun {
  return { ...run, phase: "listening", played: [], shift: 0 };
}

export function hearEcho(run: EchoRun, midi: number): EchoRun {
  if (run.phase === "home") {
    const home = stepOf(midi, run.key) === 0;
    return home ? { ...run, phase: "playing" } : { ...run, notHome: midi };
  }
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

function octaveShift(phrase: number[], first: number): number {
  const away = first - (phrase[0] ?? first);
  return away % 12 === 0 ? away : 0;
}

export function nextPhrase(run: EchoRun): EchoRun {
  const results = run.results.length > run.at ? run.results : [...run.results, false];
  return { ...run, at: run.at + 1, phase: "playing", played: [], shift: 0, results };
}

export function countAsRight(run: EchoRun): EchoRun {
  const results = [...run.results.slice(0, run.at), true];
  return { ...run, phase: "right", played: phraseOf(run), results };
}

export function isEchoOver(run: EchoRun): boolean {
  return run.at >= run.phrases.length;
}

export function firstWrong({ played }: EchoRun, phrase: number[]): number {
  return played.findIndex((note, i) => note !== phrase[i]);
}

export function phraseItem(level: number): string {
  return `phrase:minor:${level + 1}`;
}
