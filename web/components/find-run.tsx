// One run of Find it, filling the page: a note to find, the neck, and how it's going.

import { useEffect } from "preact/hooks";
import { median } from "../audio/delay";
import { type Answer, firstAnswers, isAnswered, itemOf, type Run } from "../lib/find";
import type { FindSession } from "../lib/find-session";
import { listenLine, promptLines, promptName, runTitle } from "../lib/find-words";
import type { Guitar } from "../lib/guitar";
import { midiAt, noteName, type Position } from "../lib/notes";
import { useStore } from "../lib/store";
import { Connect, Problem, useConnected } from "./connect";
import { type Mark, Neck } from "./neck";

interface Props {
  guitar: Guitar;
  session: FindSession;
  run: Run;
}

export function FindRun({ guitar, session, run }: Props) {
  const connected = useConnected(guitar);
  useEffect(() => session.listen(), [session]);
  return (
    <div class="run">
      <TopBar run={run} onStop={() => session.stop()} />
      {connected ? <Asking session={session} run={run} /> : <Connect guitar={guitar} />}
    </div>
  );
}

function TopBar({ run, onStop }: { run: Run; onStop: () => void }) {
  return (
    <header>
      <button type="button" class="close" aria-label="Stop" onClick={onStop}>
        <svg aria-hidden="true" viewBox="0 0 18 18">
          <path d="M4 4l10 10M14 4L4 14" />
        </svg>
      </button>
      <strong>{runTitle(run)}</strong>
      <div class="steps" aria-hidden="true">
        {run.prompts.map((prompt, index) => (
          <span
            // Repeats share a prompt, so the place in the run is the only key.
            key={`${itemOf(prompt)} ${index}`}
            class={index < run.answers.length ? "step done" : "step"}
          />
        ))}
      </div>
      <span class="count">
        {run.at + 1} of {run.prompts.length}
      </span>
    </header>
  );
}

function Asking({ session, run }: Omit<Props, "guitar">) {
  const prompt = run.prompts[run.at];
  const { attempts, problem } = useStore(session.log.store);
  const { big, small } = promptLines(attempts ?? [], run);
  const last = run.answers.at(-1);
  return (
    <>
      <div class="asking">
        <div aria-live="polite">
          <h1 class="hero">{big}</h1>
          <p>{small}</p>
        </div>
        <Score answers={firstAnswers(run)} />
      </div>
      <Problem text={problem} />
      <Neck
        label={prompt === undefined ? "Guitar neck" : `Guitar neck. Find ${promptName(prompt)}.`}
        active={prompt?.string}
        mark={(position) => markFor(run, position)}
      />
      <footer>
        <span aria-live="polite">{listenLine(run)}</span>
        <div class="buttons">
          <button
            type="button"
            disabled={run.shown || isAnswered(run)}
            onClick={() => session.show()}
          >
            Show me
          </button>
          <button type="button" disabled={isAnswered(run)} onClick={() => session.skip()}>
            Skip
          </button>
        </div>
        {last === undefined ? (
          <span />
        ) : (
          <button type="button" class="plain" onClick={() => session.overrule()}>
            {last.right ? "Count the last one as missed" : "Count the last one as right"}
          </button>
        )}
      </footer>
    </>
  );
}

function Score({ answers }: { answers: Answer[] }) {
  const times = answers.map(({ seconds }) => seconds).filter((seconds) => seconds !== null);
  return (
    <dl class="score">
      <div>
        <dd>{answers.filter(({ right }) => right).length}</dd>
        <dt>In time</dt>
      </div>
      <div>
        <dd>{times.length === 0 ? "–" : `${median(times).toFixed(1)} s`}</dd>
        <dt>Per note</dt>
      </div>
    </dl>
  );
}

function markFor(run: Run, position: Position): { kind: Mark; text: string } {
  const none = { kind: "none", text: "" } as const;
  const prompt = run.prompts[run.at];
  const pitch = midiAt(position) % 12;
  const item = itemOf({ string: position.string, pitch });
  const text = noteName(pitch);
  if (prompt !== undefined && itemOf(prompt) === item && !isAnswered(run)) {
    return run.shown ? { kind: "asked", text } : none;
  }
  // When learning one note, the places already found stay up so its pattern shows.
  const visible = run.kind === "new" ? run.answers : run.answers.slice(run.at);
  const answer = visible.findLast((each) => itemOf(each.prompt) === item);
  if (answer === undefined) {
    return none;
  }
  return { kind: answer.right ? "right" : "wrong", text };
}
