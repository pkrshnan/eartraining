// The first page: gets the guitar connected, then shows each note played and where else it is.

import { type FindSession, progressOf } from "../lib/find-session";
import { practiceLine } from "../lib/find-words";
import type { Guitar, SoundingNote } from "../lib/guitar";
import { fullName, midiAt, noteName, type Position } from "../lib/notes";
import { useStore } from "../lib/store";
import type { TunerSession } from "../lib/tuner-session";
import { placesLine } from "../lib/words";
import { ConnectButton, useConnected } from "./connect";
import { type Mark, Neck } from "./neck";

const DATE = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

interface Props {
  guitar: Guitar;
  tuner: TunerSession;
  find: FindSession;
}

export function Today({ guitar, tuner, find }: Props) {
  const connected = useConnected(guitar);
  const { note } = useStore(guitar.store);
  return (
    <>
      <section>
        <div class="status">
          <span>{DATE.format(new Date())}</span>
          <span class={connected ? "link-state connected" : "link-state"}>
            {connected ? "Guitar connected" : "Guitar not connected"}
          </span>
        </div>
        {connected ? <Ready tuner={tuner} find={find} /> : <NotConnected guitar={guitar} />}
      </section>
      <Playing note={note} connected={connected} />
    </>
  );
}

function NotConnected({ guitar }: { guitar: Guitar }) {
  return (
    <>
      <h1>Plug in, connect and tune up.</h1>
      <p>Use the front jack of the Scarlett, with Inst and Direct on.</p>
      <ConnectButton guitar={guitar} />
    </>
  );
}

function Ready({ tuner, find }: { tuner: TunerSession; find: FindSession }) {
  const inTune = useStore(tuner.store).tuned.every(Boolean);
  const { attempts } = useStore(find.log.store);
  const practice = attempts === null ? "Play anything." : practiceLine(progressOf(attempts));
  return (
    <>
      <h1>{inTune ? `You're in tune. ${practice}` : "Tune up, then practise."}</h1>
      <div class="buttons">
        <a class={inTune ? "secondary" : "primary"} href="#/tuner">
          {inTune ? "Check tuning" : "Tune up"}
        </a>
        <a class={inTune ? "primary" : "secondary"} href="#/fretboard">
          Practise the fretboard
        </a>
        <a class="secondary" href="#/ear">
          Train your ear
        </a>
      </div>
    </>
  );
}

function Playing({ note, connected }: { note: SoundingNote | null; connected: boolean }) {
  const waiting = connected ? "Play a note to see it here." : "Your notes will show here.";
  const line = note === null ? waiting : placesLine(note.midi);
  return (
    <section>
      <div class="heading">
        <h2>What you're playing</h2>
        <span>{note === null ? "" : `Outlined: other ${noteName(note.midi)} notes`}</span>
      </div>
      <div class={note?.sounding === true ? "hero" : "hero faded"}>
        {note === null ? "–" : fullName(note.midi)}
      </div>
      <p>{line}</p>
      <Neck label={`Guitar neck. ${line}`} mark={(position) => markFor(note, position)} />
    </section>
  );
}

function markFor(note: SoundingNote | null, position: Position): { kind: Mark; text: string } {
  const midi = midiAt(position);
  if (note === null || (midi - note.midi) % 12 !== 0) {
    return { kind: "none", text: "" };
  }
  return { kind: midi === note.midi ? "here" : "octave", text: noteName(midi) };
}
