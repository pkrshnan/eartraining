// The guitar neck, with frets spaced as on a real one and the low E string at the bottom.

import { keyOf } from "../lib/check";
import { LAST_FRET, type Position, STRINGS } from "../lib/notes";

export type Mark = "right" | "wrong" | "asked" | "unplayed" | "here" | "octave" | "none";

interface Props {
  label: string;
  mark: (position: Position) => { kind: Mark; text: string };
  /** The string being asked for, drawn brighter. */
  active?: number;
}

const WIDTH = 1180;
const NUT = 52;
const TOP = 22;
const GAP = 42;
const HEIGHT = TOP + GAP * 5 + 48;
const INLAYS = [3, 5, 7, 9];
const NUMBERED = [...INLAYS, 12];

const FRETS = Array.from({ length: LAST_FRET }, (_, i) => i + 1);

/** Each fret is a semitone: the string left to vibrate shrinks by the twelfth root of two. */
function fretX(fret: number): number {
  const reach = (1 - 2 ** (-fret / 12)) / (1 - 2 ** (-LAST_FRET / 12));
  return NUT + (WIDTH - NUT - 8) * reach;
}

function dotX(fret: number): number {
  return fret === 0 ? NUT - 28 : (fretX(fret - 1) + fretX(fret)) / 2;
}

function stringY(string: number): number {
  return TOP + GAP * string;
}

export function Neck({ label, mark, active }: Props) {
  return (
    <div class="neck">
      <svg role="img" aria-label={label} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        <Board active={active} />
        {STRINGS.flatMap((_, string) =>
          [0, ...FRETS].map((fret) => {
            const position = { string, fret };
            return <Dot key={keyOf(position)} position={position} {...mark(position)} />;
          }),
        )}
      </svg>
    </div>
  );
}

function Board({ active }: { active: number | undefined }) {
  return (
    <>
      {INLAYS.map((fret) => (
        <circle key={fret} class="inlay" cx={dotX(fret)} cy={stringY(2.5)} r="5" />
      ))}
      {[1.5, 3.5].map((string) => (
        <circle key={string} class="inlay" cx={dotX(12)} cy={stringY(string)} r="5" />
      ))}
      {FRETS.map((fret) => (
        <line
          key={fret}
          class="fret"
          x1={fretX(fret)}
          x2={fretX(fret)}
          y1={stringY(0)}
          y2={stringY(5)}
        />
      ))}
      <line class="nut" x1={NUT} x2={NUT} y1={stringY(0) - 1} y2={stringY(5) + 2} />
      {STRINGS.map(({ name }, string) => (
        <line
          key={name}
          class={string === active ? "string active" : "string"}
          x1={NUT}
          x2={WIDTH}
          y1={stringY(string)}
          y2={stringY(string)}
          stroke-width={1 + string * 0.45}
        />
      ))}
      {STRINGS.map(({ name, letter }, string) => (
        <text
          key={name}
          class={string === active ? "string-name active" : "string-name"}
          x={dotX(0)}
          y={stringY(string) + 4.6}
        >
          {letter}
        </text>
      ))}
      {NUMBERED.map((fret) => (
        <text key={fret} class="fret-number" x={dotX(fret)} y={HEIGHT - 4}>
          {fret}
        </text>
      ))}
    </>
  );
}

const RADIUS: Record<Mark, number> = {
  right: 14,
  wrong: 13,
  asked: 13,
  unplayed: 4,
  here: 14,
  octave: 13,
  none: 0,
};

function Dot({ position, kind, text }: { position: Position; kind: Mark; text: string }) {
  if (kind === "none") {
    return null;
  }
  const [x, y] = [dotX(position.fret), stringY(position.string)];
  return (
    <g class={`dot ${kind}`}>
      <circle cx={x} cy={y} r={RADIUS[kind]} />
      {text === "" ? null : (
        <text x={x} y={y + 4.6}>
          {text}
        </text>
      )}
    </g>
  );
}
