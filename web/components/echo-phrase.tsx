// One phrase of Echo it: listen, play it back, and see where the two differ.

import { useEffect } from "preact/hooks";
import { type EchoRun, firstWrong, LEVELS, phraseOf } from "../lib/echo";
import type { EchoSession } from "../lib/echo-session";
import { echoLine, echoPlace } from "../lib/echo-words";
import type { Guitar } from "../lib/guitar";
import { degreeOf, isInReach, nameIn } from "../lib/keys";
import { midiAt, type Position } from "../lib/notes";
import { useStore } from "../lib/store";
import { Connect, Problem, useConnected } from "./connect";
import { type Mark, Neck } from "./neck";
import { TopBar } from "./top-bar";

interface Props {
  guitar: Guitar;
  session: EchoSession;
  run: EchoRun;
}

export function EchoPhrase({ guitar, session, run }: Props) {
  const connected = useConnected(guitar);
  return (
    <div class="run">
      <TopBar
        title="Ear"
        done={run.results.length}
        total={run.phrases.length}
        onStop={() => session.stop()}
      />
      {connected ? <Phrase session={session} run={run} /> : <Connect guitar={guitar} />}
    </div>
  );
}

function Phrase({ session, run }: Omit<Props, "guitar">) {
  const { problem } = useStore(session.log.store);
  useEffect(() => session.start(), [session]);
  const wrong = run.phase === "wrong";
  const finding = run.phase === "home";
  const right = run.results.filter(Boolean).length;
  return (
    <>
      <div class="phrase">
        <div>
          <h1 aria-live="polite">{echoLine(run)}</h1>
          <p>{echoPlace(run)}</p>
          <Problem text={problem} />
          <div class="buttons">
            <button type="button" disabled={!wrong} onClick={() => session.retry()}>
              Try again
            </button>
            <button type="button" disabled={finding} onClick={() => session.playPhrase()}>
              Hear it
            </button>
            <button
              type="button"
              onClick={() => (finding ? session.playHome() : session.playPhrase(true))}
            >
              Hear the key
            </button>
            <button
              type="button"
              disabled={finding || run.phase === "right"}
              onClick={() => session.next()}
            >
              Next phrase
            </button>
          </div>
        </div>
        {finding ? null : <Lanes run={run} />}
      </div>
      <Neck label="Guitar neck with the notes of this level" mark={(at) => markFor(run, at)} />
      <footer>
        <span>{right} right first time</span>
        <span />
        {wrong ? (
          <button type="button" class="plain" onClick={() => session.countAsRight()}>
            I did play it
          </button>
        ) : (
          <span />
        )}
      </footer>
    </>
  );
}

const WIDTH = 600;
const LEFT = 64;
const LANE = 44;

/** The phrase as blocks, high notes at the top. The answer stays hidden until you've played. */
function Lanes({ run }: { run: EchoRun }) {
  const phrase = phraseOf(run);
  const answered = run.phase === "right" || run.phase === "wrong";
  const shown = [...run.played, ...(answered ? phrase : [])];
  const steps = LEVELS[run.level]?.steps ?? [];
  const midis = [...new Set([...steps.map((step) => run.key.root + step), ...shown])].sort(
    (a, b) => b - a,
  );
  const width = (WIDTH - LEFT) / phrase.length;
  const y = (midi: number) => midis.indexOf(midi) * LANE + LANE / 2;
  const block = (midi: number, index: number, kind: string) => {
    const label = { target: "Phrase", wrong: "You" }[kind];
    const x = LEFT + index * width;
    return (
      <g key={`${kind} ${index}`}>
        <rect
          class={`block ${kind}`}
          x={x + 6}
          y={y(midi) - 15}
          width={width - 12}
          height="30"
          rx="8"
        />
        {label === undefined ? null : (
          <text class="block-label" x={x + width / 2} y={y(midi) + 4.5}>
            {label}
          </text>
        )}
      </g>
    );
  };
  return (
    <svg
      class="lanes"
      role="img"
      aria-label="Your notes"
      viewBox={`0 0 ${WIDTH} ${midis.length * LANE}`}
    >
      {midis.map((midi) => (
        <g key={midi}>
          <text class="degree" x="0" y={y(midi) + 5}>
            {degreeOf(midi, run.key)}
          </text>
          <text class="quiet" x="32" y={y(midi) + 5}>
            {nameIn(run.key, midi)}
          </text>
          <line x1={LEFT} x2={WIDTH} y1={y(midi)} y2={y(midi)} />
        </g>
      ))}
      {answered
        ? phrase.map((midi, i) => (run.played[i] === midi ? null : block(midi, i, "target")))
        : null}
      {run.played.map((midi, i) => block(midi, i, playedKind(run, phrase, i)))}
    </svg>
  );
}

function playedKind(run: EchoRun, phrase: number[], index: number): string {
  if (run.phase === "listening") {
    return "played";
  }
  return run.played[index] === phrase[index] ? "right" : "wrong";
}

/** The level's notes under one hand position, with the answer marked once you've played. */
function markFor(run: EchoRun, position: Position): { kind: Mark; text: string } {
  const midi = midiAt(position);
  const inReach = run.phase !== "home" && isInReach(position, run.key);
  const kind = inReach ? (answerMark(run, midi) ?? levelMark(run, midi)) : "none";
  return { kind, text: degreeOf(midi, run.key) };
}

function answerMark(run: EchoRun, midi: number): Mark | null {
  const phrase = phraseOf(run);
  if (run.phase === "right") {
    return phrase.includes(midi) ? "right" : null;
  }
  if (run.phase !== "wrong") {
    return null;
  }
  const at = firstWrong(run, phrase);
  if (midi === phrase[at]) {
    return "here";
  }
  return midi === run.played[at] ? "wrong" : null;
}

function levelMark(run: EchoRun, midi: number): Mark {
  const steps = LEVELS[run.level]?.steps ?? [];
  return steps.includes(midi - run.key.root) ? "octave" : "none";
}
