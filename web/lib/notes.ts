const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "G♯", "A", "B♭", "B"];

export const STRINGS = [
  { name: "high E", letter: "E", open: 64 },
  { name: "B", letter: "B", open: 59 },
  { name: "G", letter: "G", open: 55 },
  { name: "D", letter: "D", open: 50 },
  { name: "A", letter: "A", open: 45 },
  { name: "low E", letter: "E", open: 40 },
] as const;

export const LAST_FRET = 12;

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

export function fullName(midi: number): string {
  return `${noteName(midi)}${Math.floor(midi / 12) - 1}`;
}

export function frequencyOf(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function nearestNote(frequency: number): { midi: number; cents: number } {
  const exact = 69 + 12 * Math.log2(frequency / 440);
  const midi = Math.round(exact);
  return { midi, cents: (exact - midi) * 100 };
}
