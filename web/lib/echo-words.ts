// The sentences Echo it shows.

import { type EchoRun, firstWrong, phraseOf } from "./echo";
import { degreeOf, keyName, nameIn } from "./keys";

const PLACES = ["first", "second", "third", "fourth", "fifth", "sixth"];

export function echoLine(run: EchoRun): string {
  const phrase = phraseOf(run);
  if (run.phase === "home") {
    return run.notHome === null
      ? "Find home: play the note this chord rests on."
      : `${nameIn(run.key, run.notHome)} isn't home. Listen for the lowest note.`;
  }
  if (run.phase === "playing") {
    return "Listen.";
  }
  if (run.phase === "right") {
    return `Right: ${phrase.map((midi) => degreeOf(midi, run.key)).join(", ")}.`;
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
  const place = `The ${PLACES[at]} note was ${degreeOf(target, run.key)}.`;
  return `${place} You played ${degreeOf(played, run.key)}, ${fretsAway(played - target)}.`;
}

function fretsAway(semitones: number): string {
  const size = Math.abs(semitones);
  const amount = size === 1 ? "one fret" : `${size} frets`;
  return `${amount} ${semitones > 0 ? "higher" : "lower"}`;
}

/** The key stays hidden until you've found home. */
export function echoPlace(run: EchoRun): string {
  const place = `hrase ${run.at + 1} of ${run.phrases.length}`;
  return run.phase === "home" ? `P${place}` : `${keyName(run.key)}, p${place}`;
}

export function echoResult({ results }: EchoRun): string {
  const right = results.filter(Boolean).length;
  return `${right} of ${results.length} phrases right first time.`;
}
