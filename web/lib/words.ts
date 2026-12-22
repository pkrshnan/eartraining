// The sentences the pages show.

import { allPositions, type Check, mistake, placeName, score, wrongResults } from "./check";
import type { CheckView } from "./check-session";
import type { SoundingNote } from "./guitar";
import { fullName, midiAt, STRINGS } from "./notes";
import { IN_TUNE_CENTS, type TunerState } from "./tuner";

export function describeCents(cents: number): string {
  const size = Math.round(Math.abs(cents));
  if (size === 0) {
    return "in tune";
  }
  return `${size} ${size === 1 ? "cent" : "cents"} ${cents > 0 ? "sharp" : "flat"}`;
}

export function headline(check: Check): string {
  const position = check.queue[0];
  return position === undefined ? "Every fret is checked." : `Play ${placeName(position)}.`;
}

export function heardLine(check: Check, note: SoundingNote | null): string {
  if (check.wrong !== null) {
    return `That sounded like ${fullName(check.wrong)}. Play it again, or skip it.`;
  }
  if (note === null) {
    return "Listening";
  }
  return `${note.sounding ? "Heard now" : "Heard last"}, ${describeCents(note.cents)}`;
}

export function scoreLine(check: Check): string {
  const { right, checked } = score(check);
  return checked === 0 ? "Nothing checked yet" : `${right} of ${checked} heard correctly`;
}

export function wrongLine(check: Check): string {
  const wrong = wrongResults(check);
  const [only] = wrong;
  if (only === undefined || wrong.length > 1) {
    return wrong.length > 1 ? `${wrong.length} frets were misheard` : "";
  }
  const { string, fret } = only.position;
  const name = STRINGS[string]?.name ?? "";
  const place =
    fret === 0 ? `Open ${name}` : `${name.replace(/^./, (c) => c.toUpperCase())}, fret ${fret},`;
  return `${place} was heard ${mistake(only.position, only.heard)}`;
}

export function delayLine(delay: CheckView["delay"]): string {
  if (delay === null) {
    return "Not measured";
  }
  if (delay === "measuring") {
    return "Measuring";
  }
  if (delay === "not found") {
    return "The test sound didn't come back";
  }
  return `${Math.round(delay.ms)} ms, varies by ${Math.round(delay.spreadMs)}`;
}

export function tuningLine(cents: number): string {
  if (Math.abs(cents) <= IN_TUNE_CENTS) {
    return "In tune";
  }
  const frets = Math.round(Math.abs(cents) / 100);
  const far = `About ${frets} ${frets === 1 ? "fret" : "frets"} ${cents > 0 ? "sharp" : "flat"}`;
  const amount = Math.abs(cents) < 100 ? describeCents(cents) : far;
  return `${amount}. ${cents < 0 ? "Tighten" : "Loosen"} the string.`.replace(/^./, (first) =>
    first.toUpperCase(),
  );
}

export function tunerHeadline({ tuned, reading }: TunerState): string {
  if (tuned.every(Boolean)) {
    return "All six strings are in tune.";
  }
  return reading === null
    ? "Pluck a string."
    : `Tuning the ${STRINGS[reading.string]?.name} string.`;
}

/** Such as "A2 is in 2 places up to fret 12." */
export function placesLine(midi: number): string {
  const count = allPositions().filter((position) => midiAt(position) === midi).length;
  if (count === 0) {
    return `${fullName(midi)} isn't between the open strings and fret 12.`;
  }
  return `${fullName(midi)} is in ${count} ${count === 1 ? "place" : "places"} up to fret 12.`;
}
