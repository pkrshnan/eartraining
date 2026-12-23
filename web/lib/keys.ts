// Keys: which notes belong to one, and what each is called and feels like within it.

import type { TimedNote } from "../audio/player";
import { noteName, type Position } from "./notes";

export type Mode = "minor" | "major";

export interface Key {
  /** The home note, between G3 and C4 so an octave above it stays under the hand. */
  root: number;
  mode: Mode;
}

/** The notes of each key, in semitones above home. */
export const SCALES: Record<Mode, number[]> = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
};

const LOWEST_ROOT = 55;
const ROOTS = 6;
const DEGREES = ["1", "♭2", "2", "♭3", "3", "4", "♭5", "5", "♭6", "6", "♭7", "7"];

const FEELS: Record<Mode, Record<number, string>> = {
  minor: {
    0: "Home. The music could stop here.",
    2: "Restless. It leans down to 1 or up to ♭3.",
    3: "Dark but steady. This is the note that makes a key minor.",
    5: "Hangs in the air, and leans down to ♭3.",
    7: "Open and steady, but not finished.",
    8: "Heavy. It wants to fall to 5.",
    10: "Looks up to 1, without much of a push.",
  },
  major: {
    0: "Home. The music could stop here.",
    2: "Light. It leans down to 1.",
    4: "Bright and steady. This is the note that makes a key major.",
    5: "Leans down to 3.",
    7: "Open and steady, but not finished.",
    9: "Sweet. It wants to fall to 5.",
    11: "Pulls hard up to 1, one fret away.",
  },
};

export function randomKey(random: () => number, mode?: Mode): Key {
  const root = LOWEST_ROOT + Math.floor(random() * ROOTS);
  return { root, mode: mode ?? (random() < 0.5 ? "minor" : "major") };
}

export function keyName(key: Key): string {
  return `${nameIn(key, key.root)} ${key.mode}`;
}

const LETTERS = "CDEFGAB";
const NATURALS = [0, 2, 4, 5, 7, 9, 11];

/**
 * A note's name as the key spells it. A key uses each letter once, so the 3rd of B major is D♯
 * and never E♭, though they are the same fret.
 */
export function nameIn(key: Key, midi: number): string {
  const home = homeName(key);
  const place = SCALES[key.mode].indexOf(stepOf(midi, key));
  if (place === -1) {
    return noteName(midi);
  }
  const letter = (LETTERS.indexOf(home.charAt(0)) + place) % LETTERS.length;
  const above = (((midi - (NATURALS[letter] ?? 0)) % 12) + 12) % 12;
  const sign = { 0: "", 1: "♯", 2: "𝄪", 10: "𝄫", 11: "♭" }[above] ?? "";
  return `${LETTERS[letter]}${sign}`;
}

/** G♯ major would need a double sharp, so it is written as A♭ major. */
function homeName({ root, mode }: Key): string {
  const name = noteName(root);
  return name === "G♯" && mode === "major" ? "A♭" : name;
}

/** Semitones above home, whatever the octave: 0 to 11. */
export function stepOf(midi: number, { root }: Key): number {
  return (((midi - root) % 12) + 12) % 12;
}

/** Such as "♭3": a note's number in the key, whatever the octave. */
export function degreeOf(midi: number, key: Key): string {
  return DEGREES[stepOf(midi, key)] ?? "";
}

export function feelOf(midi: number, key: Key): string {
  return FEELS[key.mode][stepOf(midi, key)] ?? "";
}

export function isInKey(midi: number, key: Key): boolean {
  return SCALES[key.mode].includes(stepOf(midi, key));
}

/** Frets around home on the D string, which hold every note of the key in one hand position. */
export function isInReach({ fret }: Position, { root }: Key): boolean {
  const home = root - 50;
  return fret >= home - 3 && fret <= home + 1;
}

const STRUM_SECONDS = 0.03;

/** The key's own chord with home in the bass, strummed. */
export function homeChord({ root, mode }: Key, seconds: number): TimedNote[] {
  const third = mode === "minor" ? 3 : 4;
  const notes = [root - 12, root - 5, root, root + third, root + 7];
  return notes.map((midi, i) => ({ midi, at: i * STRUM_SECONDS, seconds }));
}
