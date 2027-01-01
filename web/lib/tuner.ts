import { median } from "../audio/delay";
import { STRINGS } from "./notes";

export interface TunerState {
  chosen: number | null;
  reading: { string: number; cents: number } | null;
  sounding: boolean;
  tuned: boolean[];
  recent: number[];
}

export const IN_TUNE_CENTS = 3;
const OUT_OF_TUNE_CENTS = 6;
const READINGS = 5;
const FIRST_READING = 2;
const NEW_NOTE_CENTS = 80;
const TOO_FAR_CENTS = 700;

export function startTuner(): TunerState {
  const tuned = STRINGS.map(() => false);
  return { chosen: null, reading: null, sounding: false, tuned, recent: [] };
}

export function chooseString(state: TunerState, chosen: number | null): TunerState {
  return { ...state, chosen, reading: null, sounding: false, recent: [] };
}

export function hearPitch(state: TunerState, frequency: number | null): TunerState {
  const heard = frequency === null ? null : locate(frequency, state.chosen);
  if (heard === null) {
    return { ...state, sounding: false, recent: [] };
  }
  const { string } = heard;
  const last = state.recent.at(-1);
  const continues =
    state.reading?.string === string &&
    last !== undefined &&
    Math.abs(heard.cents - last) < NEW_NOTE_CENTS;
  const recent = [...(continues ? state.recent : []), heard.cents].slice(-READINGS);
  const cents = median(recent);
  const showing = recent.length >= FIRST_READING || state.reading?.string !== string;
  const tuned = state.tuned.map((was, i) => (i === string ? isTuned(was, recent, cents) : was));
  const reading = showing ? { string, cents } : state.reading;
  return { ...state, reading, sounding: true, tuned, recent };
}

function isTuned(was: boolean, recent: number[], cents: number): boolean {
  if (recent.length < READINGS) {
    return was;
  }
  const limit = was ? OUT_OF_TUNE_CENTS : IN_TUNE_CENTS;
  return Math.abs(cents) <= limit;
}

function locate(frequency: number, chosen: number | null): TunerState["reading"] {
  const midi = 69 + 12 * Math.log2(frequency / 440);
  const from = (string: number) => (midi - (STRINGS[string]?.open ?? 0)) * 100;
  const all = STRINGS.map((_, string) => string);
  const string = chosen ?? all.reduce((a, b) => (Math.abs(from(b)) < Math.abs(from(a)) ? b : a));
  const cents = from(string);
  return Math.abs(cents) > TOO_FAR_CENTS ? null : { string, cents };
}
