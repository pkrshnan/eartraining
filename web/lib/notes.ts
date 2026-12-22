// Pitches and where they sit on a guitar in standard tuning. MIDI numbers are used throughout:
// 40 is the low E string, 60 is middle C (C4), and one step is one fret.

const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "G♯", "A", "B♭", "B"];

/** Strings from the thinnest to the thickest, the order tab and the neck drawing use. */
export const STRINGS = [
  { name: "high E", letter: "E", open: 64 },
  { name: "B", letter: "B", open: 59 },
  { name: "G", letter: "G", open: 55 },
  { name: "D", letter: "D", open: 50 },
  { name: "A", letter: "A", open: 45 },
  { name: "low E", letter: "E", open: 40 },
] as const;

export const LAST_FRET = 12;

/** A place on the neck. `string` is an index into STRINGS; fret 0 is the open string. */
export interface Position {
  string: number;
  fret: number;
}

export function midiAt({ string, fret }: Position): number {
  const open = STRINGS[string]?.open;
  if (open === undefined) {
    throw new RangeError(`No string ${string}`);
  }
  return open + fret;
}

export function noteName(midi: number): string {
  return NAMES[((midi % 12) + 12) % 12] ?? "";
}

/** The name with its octave, such as "F3". */
export function fullName(midi: number): string {
  return `${noteName(midi)}${Math.floor(midi / 12) - 1}`;
}

export function frequencyOf(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** The nearest note to a frequency, and how far off it is in cents (100 cents is one fret). */
export function nearestNote(frequency: number): { midi: number; cents: number } {
  const exact = 69 + 12 * Math.log2(frequency / 440);
  const midi = Math.round(exact);
  return { midi, cents: (exact - midi) * 100 };
}
