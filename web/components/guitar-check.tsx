import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { median } from "../audio/delay";
import { levelAdvice, noiseWord } from "../audio/level";
import { type Check, keyOf, score, wrongResults } from "../lib/check";
import type { CheckSession, CheckView } from "../lib/check-session";
import type { Guitar, GuitarView, SoundingNote } from "../lib/guitar";
import { fullName, midiAt, noteName, type Position } from "../lib/notes";
import { useStore } from "../lib/store";
import { delayLine, headline, heardLine, scoreLine, wrongLine } from "../lib/words";
import { Connect, Problem, useConnected } from "./connect";
import { type Mark, Neck } from "./neck";
import { PageHead } from "./page-head";
import { TuningNeedle } from "./tuning-needle";

export function GuitarCheck({ guitar, session }: { guitar: Guitar; session: CheckSession }) {
  const input = useStore(guitar.store);
  const view = useStore(session.store);
  useEffect(() => session.start(), [session]);
  if (!useConnected(guitar)) {
    return <Connect guitar={guitar} />;
  }
  return (
    <div class="page">
      <PageHead name="Guitar check" title={headline(view.check)} />
      <section class="panel now">
        <Playing check={view.check} note={input.note} />
        <Readings input={input} view={view} onPick={(id) => void guitar.connect(id)} />
      </section>
      <Results view={view} session={session} />
    </div>
  );
}

function Playing({ check, note }: { check: Check; note: SoundingNote | null }) {
  return (
    <div>
      <div class={note?.sounding === true ? "hero" : "hero faded"}>
        {note === null ? "–" : fullName(note.midi)}
      </div>
      <TuningNeedle cents={note?.cents ?? 0} sounding={note?.sounding === true} />
      <p class={check.wrong === null ? "" : "strong"} aria-live="polite">
        {heardLine(check, note)}
      </p>
    </div>
  );
}

interface ReadingsProps {
  input: GuitarView;
  view: CheckView;
  onPick: (deviceId: string) => void;
}

function Readings({ input, view, onPick }: ReadingsProps) {
  const advice = levelAdvice(input.peakDb);
  const recognised = view.recogniseMs;
  return (
    <div>
      <Problem text={input.problem ?? view.problem} />
      <dl>
        <Row name="Input">
          <InputMenu input={input} onPick={onPick} />
        </Row>
        <Row name="Level">
          <span class="meter" aria-hidden="true">
            <span
              class={advice === "Too loud" ? "bad" : ""}
              style={{ width: `${Math.max(0, Math.min(100, ((input.peakDb + 60) / 60) * 100))}%` }}
            />
          </span>
          {advice}
        </Row>
        <Row name="Background noise">{noiseWord(input.noiseDb)}</Row>
        <Row name="Time to recognise a note">
          {recognised.length === 0 ? "–" : `${Math.round(median(recognised))} ms`}
        </Row>
        <Row name="Delay through the browser">{delayLine(view.delay)}</Row>
      </dl>
    </div>
  );
}

function Row({ name, children }: { name: string; children: ComponentChildren }) {
  return (
    <div class="row">
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function InputMenu({ input, onPick }: Omit<ReadingsProps, "view">) {
  const [open, setOpen] = useState(false);
  return (
    <div class="menu">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {input.input.label || "Choose an input"}
      </button>
      {open ? (
        <ul>
          {input.inputs.map(({ label, deviceId }) => (
            <li key={deviceId}>
              <button
                type="button"
                class="menu-item"
                aria-pressed={deviceId === input.input.deviceId}
                onClick={() => {
                  setOpen(false);
                  onPick(deviceId);
                }}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Results({ view, session }: { view: CheckView; session: CheckSession }) {
  const { check } = view;
  const wrong = wrongResults(check).length;
  const { right, checked } = score(check);
  const label = `Guitar neck. ${checked} of 78 frets checked, ${right} heard correctly.`;
  return (
    <section class="panel">
      <div class="heading">
        <h2>{scoreLine(check)}</h2>
        <span>
          {view.saved ? wrongLine(check) : "Results aren't being saved. Is the server running?"}
        </span>
      </div>
      <Neck label={label} mark={(position) => markFor(view, position)} />
      <div class="buttons">
        <button type="button" disabled={check.queue.length === 0} onClick={() => session.skip()}>
          Skip this fret
        </button>
        <button type="button" disabled={wrong === 0} onClick={() => session.retryWrong()}>
          Try misheard frets again
        </button>
        <button
          type="button"
          disabled={view.delay === "measuring"}
          onClick={() => void session.measureDelay()}
        >
          Measure delay
        </button>
      </div>
    </section>
  );
}

function markFor({ check }: CheckView, position: Position): { kind: Mark; text: string } {
  const asked = check.queue[0];
  if (asked !== undefined && keyOf(asked) === keyOf(position)) {
    return { kind: "asked", text: "" };
  }
  const result = check.results[keyOf(position)];
  if (result === undefined) {
    return { kind: "unplayed", text: "" };
  }
  return { kind: result.right ? "right" : "wrong", text: noteName(midiAt(position)) };
}
