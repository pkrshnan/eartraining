// How far a note is from being in tune: the middle line is exact, each step is 5 cents.

import { describeCents } from "../lib/words";

const STEPS = Array.from({ length: 21 }, (_, i) => i - 10);
const WIDEST_CENTS = 50;

interface Props {
  cents: number;
  sounding: boolean;
  inTune?: boolean;
}

export function TuningNeedle({ cents, sounding, inTune = true }: Props) {
  const shown = Math.max(-WIDEST_CENTS, Math.min(WIDEST_CENTS, cents));
  return (
    <svg
      class={`needle${sounding ? "" : " faded"}${inTune ? "" : " off"}`}
      role="img"
      aria-label={describeCents(cents)}
      viewBox="0 0 320 34"
    >
      {STEPS.map((step) => (
        <line
          key={step}
          class={step === 0 ? "middle" : ""}
          x1={160 + step * 15}
          x2={160 + step * 15}
          y1={step === 0 ? 0 : 6}
          y2={step === 0 ? 28 : 22}
        />
      ))}
      <circle class="needle-dot" cx={160 + shown * 3} cy="14" r="7" />
    </svg>
  );
}
