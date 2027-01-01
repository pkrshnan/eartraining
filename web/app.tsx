import { render } from "preact";
import { useEffect, useMemo } from "preact/hooks";
import { Ear } from "./components/ear";
import { Fretboard } from "./components/fretboard";
import { GuitarCheck } from "./components/guitar-check";
import { Scenery } from "./components/scenery";
import { Sidebar } from "./components/sidebar";
import { Today } from "./components/today";
import { Tuner } from "./components/tuner";
import { CheckSession } from "./lib/check-session";
import { isEchoOver } from "./lib/echo";
import { EchoSession } from "./lib/echo-session";
import { isOver } from "./lib/find";
import { FindSession } from "./lib/find-session";
import { Guitar } from "./lib/guitar";
import { tickHabit } from "./lib/habit";
import { isLessonOver } from "./lib/lesson";
import { LessonSession } from "./lib/lesson-session";
import { type Page, usePage } from "./lib/page";
import { PracticeLog } from "./lib/practice-log";
import { useStore } from "./lib/store";
import { TunerSession } from "./lib/tuner-session";
import { useScene } from "./lib/use-scene";

function App() {
  const page = usePage();
  const scene = useScene();
  const { guitar, log, tuner, check, find, lessons, echo } = useMemo(createSessions, []);
  useEffect(() => void log.load(), [log]);
  const running = useRunning(page, { find, lessons, echo });
  return (
    <div class="app">
      {running ? null : <Sidebar page={page} />}
      <div class="frame-page">
        {running ? null : <Scenery scene={scene} />}
        <main>
          {page === "today" ? <Today guitar={guitar} tuner={tuner} find={find} /> : null}
          {page === "fretboard" ? <Fretboard guitar={guitar} session={find} /> : null}
          {page === "ear" ? <Ear guitar={guitar} lessons={lessons} echo={echo} /> : null}
          {page === "tuner" ? <Tuner guitar={guitar} session={tuner} /> : null}
          {page === "check" ? <GuitarCheck guitar={guitar} session={check} /> : null}
        </main>
      </div>
    </div>
  );
}

type Practice = Pick<ReturnType<typeof createSessions>, "find" | "lessons" | "echo">;

function useRunning(page: Page, { find, lessons, echo }: Practice): boolean {
  const finding = useStore(find.store).run;
  const lesson = useStore(lessons.store).run;
  const echoing = useStore(echo.store).run;
  const over = {
    find: finding !== null && isOver(finding),
    lesson: lesson !== null && isLessonOver(lesson),
    echo: echoing !== null && isEchoOver(echoing),
  };
  useHabit(over.find);
  useHabit(over.lesson);
  useHabit(over.echo);
  if (page === "fretboard") {
    return finding !== null && !over.find;
  }
  const learning = lesson !== null && !over.lesson;
  return page === "ear" && (learning || (echoing !== null && !over.echo));
}

function useHabit(finished: boolean): void {
  useEffect(() => {
    if (finished) {
      tickHabit();
    }
  }, [finished]);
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
    lessons: new LessonSession(guitar, log),
    echo: new EchoSession(guitar, log),
  };
}

const root = document.getElementById("app");
if (root !== null) {
  render(<App />, root);
}
