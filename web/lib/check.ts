// The rules of the guitar check: which fret comes next, and what counts as heard correctly.
// Pure functions over a plain state, so the page only draws it.

import { fullName, LAST_FRET, midiAt, noteName, type Position, STRINGS } from "./notes";

export interface Result {
  position: Position;
  right: boolean;
  /** What was heard last, as a MIDI number. */
  heard: number;
  cents: number;
  tries: number;
}

export interface Check {
  /** Frets still to play, in order. The first one is being asked for. */
  queue: Position[];
  results: Record<string, Result>;
  /** The last wrong note for the fret being asked for. */
  wrong: number | null;
  tries: number;
  /** The note that finished the last fret. It may still ring, so hearing it again means nothing. */
  finishedOn: number | null;
}

/** Low E to high E, open string to the 12th fret. */
export function allPositions(): Position[] {
  const positions: Position[] = [];
  for (let string = STRINGS.length - 1; string >= 0; string--) {
    for (let fret = 0; fret <= LAST_FRET; fret++) {
      positions.push({ string, fret });
    }
  }
  return positions;
}

export function keyOf({ string, fret }: Position): string {
  return `${string}:${fret}`;
}

export function startCheck(): Check {
  return { queue: allPositions(), results: {}, wrong: null, tries: 0, finishedOn: null };
}

/**
 * A right note moves on. A wrong one asks again, since a slip of the finger is common; the same
 * wrong note twice means the app is mishearing, so it is recorded and the check moves on.
 */
export function hear(check: Check, note: { midi: number; cents: number }): Check {
  const position = check.queue[0];
  if (position === undefined || note.midi === check.finishedOn) {
    return check;
  }
  const right = note.midi === midiAt(position);
  const tries = check.tries + 1;
  if (!right && note.midi !== check.wrong) {
    return { ...check, wrong: note.midi, tries };
  }
  const result = { position, right, heard: note.midi, cents: note.cents, tries };
  const results = { ...check.results, [keyOf(position)]: result };
  return { ...next({ ...check, results }), finishedOn: note.midi };
}

/** Leaves a fret unplayed and unscored. */
export function skip(check: Check): Check {
  return next(check);
}

/** Puts every wrong fret back at the front of the queue. */
export function retryWrong(check: Check): Check {
  const wrong = wrongResults(check).map((result) => result.position);
  const again = new Set(wrong.map(keyOf));
  const kept = Object.entries(check.results).filter(([key]) => !again.has(key));
  const queue = [...wrong, ...check.queue];
  return { queue, results: Object.fromEntries(kept), wrong: null, tries: 0, finishedOn: null };
}

export function wrongResults(check: Check): Result[] {
  return Object.values(check.results).filter((result) => !result.right);
}

export function score(check: Check): { right: number; checked: number } {
  const results = Object.values(check.results);
  return { right: results.length - wrongResults(check).length, checked: results.length };
}

function next(check: Check): Check {
  return { ...check, queue: check.queue.slice(1), wrong: null, tries: 0, finishedOn: null };
}

export function placeName({ string, fret }: Position): string {
  const name = STRINGS[string]?.name ?? "";
  return fret === 0 ? `the open ${name} string` : `the ${name} string, fret ${fret}`;
}

/** "an octave high", or the note's name when it isn't an octave slip. */
export function mistake(position: Position, heard: number): string {
  const expected = midiAt(position);
  const octaves = (heard - expected) / 12;
  if (Number.isInteger(octaves) && octaves !== 0) {
    const size = Math.abs(octaves) === 1 ? "an octave" : `${Math.abs(octaves)} octaves`;
    return `${size} ${octaves > 0 ? "high" : "low"}`;
  }
  return `as ${fullName(heard)} instead of ${noteName(expected)}`;
}
