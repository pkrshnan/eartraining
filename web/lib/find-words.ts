// The sentences Find it shows.

import {
  type Answer,
  FAST_SECONDS,
  firstAnswers,
  isAnswered,
  itemOf,
  type Prompt,
  type Run,
} from "./find";
import type { FindView, Progress } from "./find-session";
import { fullName, noteName, STRINGS } from "./notes";
import { remember } from "./review";

export function promptName({ string, pitch }: Prompt): string {
  return `${noteName(pitch)} on the ${stringName(string)} string`;
}

export function shortName({ string, pitch }: Prompt): string {
  return `${noteName(pitch)}, ${stringName(string)} string`;
}

export function runTitle({ kind }: Run): string {
  return { test: "Test", review: "Review", new: "New note" }[kind];
}

/** The two lines at the top: what to play, and how it went once it's played. */
export function promptLines(view: FindView, run: Run): { big: string; small: string } {
  const prompt = run.prompts[run.at];
  const answer = run.answers[run.at];
  if (prompt === undefined) {
    return { big: "", small: "" };
  }
  const every = run.kind === "new" && run.at < STRINGS.length;
  const big = every ? `Every ${noteName(prompt.pitch)}` : promptName(prompt);
  if (answer !== undefined) {
    return { big, small: `${answerLine(answer)} ${backLine(view, prompt)}` };
  }
  const ask = every ? `Now the ${stringName(prompt.string)} string` : "Play it";
  return { big, small: run.shown ? "Here it is. Play it to move on." : ask };
}

function answerLine({ right, seconds }: Answer): string {
  if (seconds === null) {
    return right ? "Counted as right." : "Missed.";
  }
  const slow = seconds > FAST_SECONDS && !right ? `, slower than ${FAST_SECONDS} s` : "";
  return `Found in ${seconds.toFixed(1)} s${slow}.`;
}

function backLine({ attempts }: FindView, prompt: Prompt): string {
  const back = backIn(attempts ?? [], prompt);
  return back === null ? "" : `Back ${back}.`;
}

/** Such as "next session" or "in 4 sessions". Null if it was never tried. */
export function backIn(attempts: NonNullable<FindView["attempts"]>, prompt: Prompt): string | null {
  const memory = remember(attempts).get(itemOf(prompt));
  if (memory === undefined) {
    return null;
  }
  const sessions = memory.due - memory.lastSession;
  return sessions === 1 ? "next session" : `in ${sessions} sessions`;
}

export function listenLine(run: Run): string {
  const prompt = run.prompts[run.at];
  if (prompt === undefined || isAnswered(run)) {
    return "";
  }
  if (run.wrong === null) {
    return "Listening";
  }
  const heard = `Heard ${fullName(run.wrong)}`;
  return run.wrong % 12 === prompt.pitch
    ? `${heard}. Right note, but not on this string.`
    : `${heard}, not it`;
}

export function resultLine(run: Run): string {
  const answers = firstAnswers(run);
  const right = answers.filter((each) => each.right).length;
  return `${right} of ${answers.length} found within ${FAST_SECONDS} seconds.`;
}

/** What to do next on the fretboard. */
export function practiceLine({ memories, due, next }: Progress): string {
  if (memories.size === 0) {
    return "Find out which notes you already know.";
  }
  if (due.length > 0) {
    return `${due.length} ${due.length === 1 ? "note is" : "notes are"} due for review.`;
  }
  return next === null
    ? "Nothing is due, and you've tried every note."
    : `Nothing is due. Next to learn: ${noteName(next)}.`;
}

function stringName(string: number): string {
  return STRINGS[string]?.name ?? "";
}
