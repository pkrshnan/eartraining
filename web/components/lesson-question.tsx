// One question of an ear lesson, filling the page.

import { useEffect } from "preact/hooks";
import type { Guitar } from "../lib/guitar";
import { type Lesson, type LessonRun, questionOf } from "../lib/lesson";
import type { LessonSession } from "../lib/lesson-session";
import { useStore } from "../lib/store";
import { Connect, Problem, useConnected } from "./connect";
import { Neck } from "./neck";
import { TopBar } from "./top-bar";

interface Props {
  guitar: Guitar;
  session: LessonSession;
  lesson: Lesson;
  run: LessonRun;
}

export function LessonQuestion({ guitar, session, lesson, run }: Props) {
  const connected = useConnected(guitar);
  return (
    <div class="run">
      <TopBar
        title={lesson.title}
        done={run.results.length}
        total={run.questions.length}
        onStop={() => session.stop()}
      />
      {connected ? (
        <Asking session={session} lesson={lesson} run={run} />
      ) : (
        <Connect guitar={guitar} />
      )}
    </div>
  );
}

function Asking({ session, lesson, run }: Omit<Props, "guitar">) {
  const { problem } = useStore(session.log.store);
  useEffect(() => session.start(), [session]);
  const question = questionOf(run);
  if (question === null) {
    return null;
  }
  const { big, small } = lesson.words(run, question);
  return (
    <>
      <div class="question" aria-live="polite">
        <h1>{big}</h1>
        <p>{small}</p>
      </div>
      <Problem text={problem} />
      <Neck
        label={`Guitar neck. ${big}`}
        active={question.string ?? undefined}
        mark={(position) => lesson.mark(run, question, position)}
      />
      <footer>
        <span>{run.results.filter(Boolean).length} right</span>
        <div class="buttons">
          <button type="button" disabled={run.done} onClick={() => session.play()}>
            Hear it
          </button>
          <button type="button" disabled={run.done || run.shown} onClick={() => session.reveal()}>
            Show me
          </button>
          <button type="button" onClick={() => session.next()}>
            {run.done ? "Next" : "Skip"}
          </button>
        </div>
        {run.tried.length > 0 && !run.done ? (
          <button type="button" class="plain" onClick={() => session.allow()}>
            I did play it
          </button>
        ) : (
          <span />
        )}
      </footer>
    </>
  );
}
