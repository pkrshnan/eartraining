import { render } from "preact";
import { useMemo } from "preact/hooks";
import { GuitarCheck } from "./components/guitar-check";
import { Sidebar } from "./components/sidebar";
import { Today } from "./components/today";
import { Tuner } from "./components/tuner";
import { CheckSession } from "./lib/check-session";
import { Guitar } from "./lib/guitar";
import { usePage } from "./lib/page";
import { TunerSession } from "./lib/tuner-session";

function App() {
  const page = usePage();
  // Made once, so the connection and any progress survive moving between pages.
  const { guitar, tuner, check } = useMemo(() => {
    const input = new Guitar();
    return { guitar: input, tuner: new TunerSession(input), check: new CheckSession(input) };
  }, []);
  return (
    <div class="app">
      <Sidebar page={page} />
      <main>
        {page === "today" ? <Today guitar={guitar} tuner={tuner} /> : null}
        {page === "tuner" ? <Tuner guitar={guitar} session={tuner} /> : null}
        {page === "check" ? <GuitarCheck guitar={guitar} session={check} /> : null}
      </main>
    </div>
  );
}

const root = document.getElementById("app");
if (root !== null) {
  render(<App />, root);
}
