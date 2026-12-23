import { render } from "preact";
import { useEffect, useMemo } from "preact/hooks";
import { Fretboard } from "./components/fretboard";
import { GuitarCheck } from "./components/guitar-check";
import { Sidebar } from "./components/sidebar";
import { Today } from "./components/today";
import { Tuner } from "./components/tuner";
import { CheckSession } from "./lib/check-session";
import { FindSession, isRunning } from "./lib/find-session";
import { Guitar } from "./lib/guitar";
import { usePage } from "./lib/page";
import { PracticeLog } from "./lib/practice-log";
import { useStore } from "./lib/store";
import { TunerSession } from "./lib/tuner-session";

function App() {
  const page = usePage();
  // Made once, so the connection and any progress survive moving between pages.
  const { guitar, log, tuner, check, find } = useMemo(createSessions, []);
  useEffect(() => void log.load(), [log]);
  // A run fills the page, so there's nothing to do but play.
  const running = isRunning(useStore(find.store)) && page === "fretboard";
  return (
    <div class="app">
      {running ? null : <Sidebar page={page} />}
      <main>
        {page === "today" ? <Today guitar={guitar} tuner={tuner} find={find} /> : null}
        {page === "fretboard" ? <Fretboard guitar={guitar} session={find} /> : null}
        {page === "tuner" ? <Tuner guitar={guitar} session={tuner} /> : null}
        {page === "check" ? <GuitarCheck guitar={guitar} session={check} /> : null}
      </main>
    </div>
  );
}

function createSessions() {
  const guitar = new Guitar();
  const log = new PracticeLog();
  return {
    guitar,
    log,
    tuner: new TunerSession(guitar),
    check: new CheckSession(guitar),
    find: new FindSession(guitar, log),
  };
}

const root = document.getElementById("app");
if (root !== null) {
  render(<App />, root);
}
