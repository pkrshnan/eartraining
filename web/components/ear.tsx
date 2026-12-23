// The ear page: choose how hard the phrases are, and see which sounds you know.

import { useEffect, useState } from "preact/hooks";
import {
  degreeOf,
  type EchoRun,
  isEchoOver,
  LEVELS,
  levelFrom,
  PHRASES,
  ROOT,
  soundItem,
} from "../lib/echo";
import type { EchoSession } from "../lib/echo-session";
import { echoResult } from "../lib/echo-words";
import type { Guitar } from "../lib/guitar";
import { noteName } from "../lib/notes";
import { type Attempt, type Memory, remember } from "../lib/review";
import { useStore } from "../lib/store";
import { Problem } from "./connect";
import { EchoPhrase } from "./echo-phrase";

export function Ear({ guitar, session }: { guitar: Guitar; session: EchoSession }) {
  const { run } = useStore(session.store);
  const { attempts, problem } = useStore(session.log.store);
  // Leaving the page ends the run. What was answered is already saved.
  useEffect(() => () => session.stop(), [session]);
  if (run !== null && !isEchoOver(run)) {
    return <EchoPhrase guitar={guitar} session={session} run={run} />;
  }
  return (
    <>
      <section>
        {run === null ? null : <Finished run={run} />}
        <Problem text={problem} />
        {attempts === null ? null : <Start attempts={attempts} session={session} run={run} />}
      </section>
      <Sounds memories={remember(attempts ?? [])} />
    </>
  );
}

function Finished({ run }: { run: EchoRun }) {
  return <h1>{echoResult(run)}</h1>;
}

interface StartProps {
  attempts: Attempt[];
  session: EchoSession;
  run: EchoRun | null;
}

function Start({ attempts, session, run }: StartProps) {
  const reached = levelFrom(attempts);
  const [chosen, setChosen] = useState<number | null>(null);
  const level = chosen ?? reached;
  return (
    <>
      {run === null ? <h1>Hear a phrase, then play it back.</h1> : null}
      <p>{PHRASES} phrases. Get 8 right first time to move up a level. Play them in any octave.</p>
      <fieldset class="levels">
        <legend>Level</legend>
        {LEVELS.map(({ name }, index) => (
          <button
            key={name}
            type="button"
            aria-pressed={index === level}
            onClick={() => setChosen(index)}
          >
            {index + 1}
          </button>
        ))}
      </fieldset>
      <p class="strong">{LEVELS[level]?.name}</p>
      <div class="buttons">
        <button type="button" class="primary" onClick={() => session.begin(level)}>
          Start level {level + 1}
        </button>
      </div>
    </>
  );
}

/** The notes of A minor. */
const SCALE = [0, 2, 3, 5, 7, 8, 10].map((step) => ROOT + step);

function Sounds({ memories }: { memories: Map<string, Memory> }) {
  return (
    <section>
      <div class="heading">
        <h2>Sounds in A minor</h2>
        <span>Missed sounds turn up more often</span>
      </div>
      <ul class="answers">
        {SCALE.map((midi) => {
          const memory = memories.get(soundItem(midi));
          return (
            <li key={midi} class={soundClass(memory)}>
              <span>
                {degreeOf(midi)}, {noteName(midi)}
              </span>
              <small>{soundWord(memory)}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function soundClass(memory: Memory | undefined): string {
  if (memory === undefined) {
    return "untried";
  }
  return memory.streak > 0 ? "right" : "missed";
}

function soundWord(memory: Memory | undefined): string {
  if (memory === undefined) {
    return "Not heard yet";
  }
  if (memory.streak === 0) {
    return "Missed last time";
  }
  return memory.streak === 1 ? "Right last time" : `Right ${memory.streak} sessions running`;
}
