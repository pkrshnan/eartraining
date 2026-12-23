// The fretboard page: what to practise next, and a map of the notes you know.

import { useEffect } from "preact/hooks";
import { FAST_SECONDS, firstAnswers, isOver, itemOf, type Run } from "../lib/find";
import { type FindSession, type Progress, progressOf } from "../lib/find-session";
import { backIn, practiceLine, resultLine, shortName } from "../lib/find-words";
import type { Guitar } from "../lib/guitar";
import { midiAt, noteName, type Position, STRINGS } from "../lib/notes";
import type { Attempt, Memory } from "../lib/review";
import { useStore } from "../lib/store";
import { Problem } from "./connect";
import { FindRun } from "./find-run";
import { type Mark, Neck } from "./neck";

const ALL_NOTES = STRINGS.length * 12;

export function Fretboard({ guitar, session }: { guitar: Guitar; session: FindSession }) {
  const { run } = useStore(session.store);
  const { attempts, problem } = useStore(session.log.store);
  // Leaving the page ends the run. What was answered is already saved.
  useEffect(() => () => session.stop(), [session]);
  if (run !== null && !isOver(run)) {
    return <FindRun guitar={guitar} session={session} run={run} />;
  }
  if (attempts === null) {
    return (
      <section>
        <Problem text={problem} />
      </section>
    );
  }
  const progress = progressOf(attempts);
  return (
    <>
      {run === null ? (
        <Start progress={progress} problem={problem} session={session} />
      ) : (
        <Finished attempts={attempts} run={run} problem={problem} onDone={() => session.stop()} />
      )}
      <Known progress={progress} />
    </>
  );
}

interface StartProps {
  progress: Progress;
  problem: string | null;
  session: FindSession;
}

function Start({ progress, problem, session }: StartProps) {
  const { memories, due, next } = progress;
  const first = memories.size === 0;
  const learn = next === null ? null : `Every ${noteName(next)}`;
  return (
    <section>
      <h1>{practiceLine(progress)}</h1>
      <p>
        {first
          ? "12 notes, about a minute. It decides what comes back for review."
          : `Find each note within ${FAST_SECONDS} seconds and it comes back less often.`}
      </p>
      <p>The app hears the note, not the string, so stay on the string it asks for.</p>
      <Problem text={problem} />
      <div class="buttons">
        {first ? (
          <button type="button" class="primary" onClick={() => session.begin("test")}>
            Start test
          </button>
        ) : null}
        {due.length > 0 ? (
          <button type="button" class="primary" onClick={() => session.begin("review")}>
            Start review
          </button>
        ) : null}
        {learn === null ? null : (
          <button
            type="button"
            class={first || due.length > 0 ? "secondary" : "primary"}
            onClick={() => session.begin("new")}
          >
            {learn}
          </button>
        )}
      </div>
    </section>
  );
}

interface FinishedProps {
  attempts: Attempt[];
  run: Run;
  problem: string | null;
  onDone: () => void;
}

function Finished({ attempts, run, problem, onDone }: FinishedProps) {
  return (
    <section>
      <h1>{resultLine(run)}</h1>
      <Problem text={problem} />
      <ul class="answers">
        {firstAnswers(run).map(({ prompt, right }) => (
          <li key={itemOf(prompt)} class={right ? "right" : "missed"}>
            <span>{shortName(prompt)}</span>
            <small>
              {right ? "Right" : "Missed"}, back {backIn(attempts, prompt)}
            </small>
          </li>
        ))}
      </ul>
      <div class="buttons">
        <button type="button" class="primary" onClick={onDone}>
          Done
        </button>
      </div>
    </section>
  );
}

function Known({ progress: { memories } }: { progress: Progress }) {
  const found = [...memories.values()].filter(({ streak }) => streak > 0).length;
  const line = `${found} of ${ALL_NOTES} notes found in time`;
  return (
    <section>
      <div class="heading">
        <h2>{line}</h2>
        <span>Green: right in two sessions or more. Blue: right once. Red: missed.</span>
      </div>
      <Neck label={`Guitar neck. ${line}.`} mark={(position) => markFor(memories, position)} />
    </section>
  );
}

function markFor(memories: Map<string, Memory>, position: Position): { kind: Mark; text: string } {
  const midi = midiAt(position);
  const memory = memories.get(itemOf({ string: position.string, pitch: midi % 12 }));
  if (memory === undefined) {
    return { kind: "none", text: "" };
  }
  const found = memory.streak > 1 ? "right" : "octave";
  return { kind: memory.streak === 0 ? "wrong" : found, text: noteName(midi) };
}
