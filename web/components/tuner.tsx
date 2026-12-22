// The tuner: follows whichever string is played, or one that was chosen.

import { useEffect } from "preact/hooks";
import type { Guitar } from "../lib/guitar";
import { fullName, STRINGS } from "../lib/notes";
import { useStore } from "../lib/store";
import { IN_TUNE_CENTS, type TunerState } from "../lib/tuner";
import type { TunerSession } from "../lib/tuner-session";
import { tunerHeadline, tuningLine } from "../lib/words";
import { Connect, useConnected } from "./connect";
import { TuningNeedle } from "./tuning-needle";

export function Tuner({ guitar, session }: { guitar: Guitar; session: TunerSession }) {
  const state = useStore(session.store);
  useEffect(() => session.start(), [session]);
  if (!useConnected(guitar)) {
    return <Connect guitar={guitar} />;
  }
  return (
    <section class="tuner">
      <h1 aria-live="polite">{tunerHeadline(state)}</h1>
      <Reading state={state} />
      <Strings state={state} onChoose={(string) => session.choose(string)} />
    </section>
  );
}

function Reading({ state: { reading, sounding } }: { state: TunerState }) {
  const cents = reading?.cents ?? 0;
  const inTune = reading !== null && Math.abs(cents) <= IN_TUNE_CENTS;
  const target = reading === null ? undefined : STRINGS[reading.string];
  return (
    <>
      <div class={sounding ? "hero" : "hero faded"}>
        {target === undefined ? "–" : fullName(target.open)}
      </div>
      <TuningNeedle cents={cents} sounding={sounding} inTune={inTune} />
      <div class="ends" aria-hidden="true">
        <span>Flat</span>
        <span>Sharp</span>
      </div>
      <p class={inTune ? "verdict good" : "verdict"}>
        {reading === null ? "Let it ring." : tuningLine(cents)}
      </p>
    </>
  );
}

interface StringsProps {
  state: TunerState;
  onChoose: (string: number | null) => void;
}

/** Low E first, as the strings are named and tuned. */
const LOW_TO_HIGH = STRINGS.map((each, string) => ({ ...each, string })).reverse();

function Strings({ state: { chosen, reading, tuned }, onChoose }: StringsProps) {
  return (
    <>
      <div class="strings">
        <button type="button" aria-pressed={chosen === null} onClick={() => onChoose(null)}>
          Auto
        </button>
        {LOW_TO_HIGH.map(({ name, letter, string }) => (
          <button
            key={name}
            type="button"
            class={reading?.string === string ? "current" : ""}
            aria-pressed={chosen === string}
            aria-label={`${name} string, ${tuned[string] === true ? "in tune" : "not tuned yet"}`}
            onClick={() => onChoose(string)}
          >
            {letter}
            <span class={tuned[string] === true ? "tuned-mark tuned" : "tuned-mark"} />
          </button>
        ))}
      </div>
      <p>
        Auto follows the string you play. If one is far out of tune, choose it first. A green dot
        means it's done.
      </p>
    </>
  );
}
