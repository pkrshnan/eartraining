// The sentences Echo it shows.

import { degreeOf, type EchoRun, firstWrong, phraseOf } from "./echo";

const PLACES = ["first", "second", "third", "fourth", "fifth", "sixth"];

export function echoLine(run: EchoRun): string {
  const phrase = phraseOf(run);
  if (run.phase === "playing") {
    return "Listen.";
  }
  if (run.phase === "right") {
    return `Right: ${phrase.map(degreeOf).join(", ")}.`;
  }
  if (run.phase === "wrong") {
    return wrongLine(run, phrase);
  }
  const left = phrase.length - run.played.length;
  return run.played.length === 0 ? "Play it back." : `${left} more to play.`;
}

function wrongLine(run: EchoRun, phrase: number[]): string {
  const at = firstWrong(run, phrase);
  const [target, played] = [phrase[at] ?? 0, run.played[at] ?? 0];
  const place = `The ${PLACES[at]} note was ${degreeOf(target)}.`;
  return `${place} You played ${degreeOf(played)}, ${fretsAway(played - target)}.`;
}

function fretsAway(semitones: number): string {
  const size = Math.abs(semitones);
  const amount = size === 1 ? "one fret" : `${size} frets`;
  return `${amount} ${semitones > 0 ? "higher" : "lower"}`;
}

export function echoResult({ results }: EchoRun): string {
  const right = results.filter(Boolean).length;
  return `${right} of ${results.length} phrases right first time.`;
}
