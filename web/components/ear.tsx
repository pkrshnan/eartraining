// The ear page: four steps from finding one note to playing back phrases.

import { useEffect, useState } from "preact/hooks";
import { EAR_STEPS, type EarStep, nextStepIndex, passedLevels } from "../lib/ear-steps";
import { isEchoOver } from "../lib/echo";
import type { EchoSession } from "../lib/echo-session";
import type { Guitar } from "../lib/guitar";
import { degreeOf, type Mode, SCALES } from "../lib/keys";
import type { LessonSession } from "../lib/lesson-session";
import { isLessonRunning } from "../lib/lesson-session";
import { type Attempt, type Memory, remember } from "../lib/review";
import { soundItem } from "../lib/sounds";
import { useStore } from "../lib/store";
import { Problem } from "./connect";
import { EchoPhrase } from "./echo-phrase";
import { LessonQuestion } from "./lesson-question";

interface Props {
  guitar: Guitar;
  lessons: LessonSession;
  echo: EchoSession;
}

export function Ear({ guitar, lessons, echo }: Props) {
  const view = useStore(lessons.store);
  const { run } = useStore(echo.store);
  const { attempts, problem } = useStore(lessons.log.store);
  // Leaving the page ends the run. What was answered is already saved.
  useEffect(
    () => () => {
      lessons.stop();
      echo.stop();
    },
    [lessons, echo],
  );
  if (view.lesson !== null && view.run !== null && isLessonRunning(view)) {
    return <LessonQuestion guitar={guitar} session={lessons} lesson={view.lesson} run={view.run} />;
  }
  if (run !== null && !isEchoOver(run)) {
    return <EchoPhrase guitar={guitar} session={echo} run={run} />;
  }
  const results = view.run?.results ?? run?.results ?? null;
  const begin = (step: EarStep, level: number) => {
    lessons.stop();
    echo.stop();
    if (step.lesson === null) {
      echo.begin(level);
    } else {
      lessons.begin(step.lesson, level);
    }
  };
  return (
    <>
      <section>
        <h1>{headline(results)}</h1>
        <Problem text={problem} />
        {attempts === null ? null : <Steps attempts={attempts} onBegin={begin} />}
      </section>
      <Sounds memories={remember(attempts ?? [])} />
    </>
  );
}

function headline(results: boolean[] | null): string {
  if (results === null) {
    return "Find the key, then the notes.";
  }
  return `${results.filter(Boolean).length} of ${results.length} right first time.`;
}

interface StepsProps {
  attempts: Attempt[];
  onBegin: (step: EarStep, level: number) => void;
}

function Steps({ attempts, onBegin }: StepsProps) {
  const [chosen, setChosen] = useState<number | null>(null);
  const open = chosen ?? nextStepIndex(attempts);
  return (
    <ol class="ear-steps">
      {EAR_STEPS.map((step, index) => {
        const passed = passedLevels(step, attempts);
        return (
          <li key={step.id}>
            <button
              type="button"
              class="step-name"
              aria-expanded={index === open}
              onClick={() => setChosen(index)}
            >
              <span>{index + 1}</span>
              <strong>{step.title}</strong>
              <span>{passed === 0 ? "Not passed yet" : `Passed level ${passed}`}</span>
            </button>
            {index === open ? <StepDetail step={step} passed={passed} onBegin={onBegin} /> : null}
          </li>
        );
      })}
    </ol>
  );
}

interface DetailProps {
  step: EarStep;
  passed: number;
  onBegin: (step: EarStep, level: number) => void;
}

function StepDetail({ step, passed, onBegin }: DetailProps) {
  const [chosen, setChosen] = useState<number | null>(null);
  const level = chosen ?? Math.min(passed, step.levels.length - 1);
  const pass = Math.ceil(step.questions * 0.8);
  return (
    <div class="step-detail">
      {step.how.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <div class="level-row">
        <fieldset class="levels">
          <legend>Level</legend>
          {step.levels.map((name, index) => (
            <button
              key={name}
              type="button"
              aria-pressed={index === level}
              onClick={() => setChosen(index)}
            >
              {index + 1}
            </button>
          ))}
        </fieldset>
        <span>
          {step.levels[level]}. {pass} of {step.questions} right to pass.
        </span>
      </div>
      <button type="button" class="primary" onClick={() => onBegin(step, level)}>
        Start level {level + 1}
      </button>
    </div>
  );
}

function Sounds({ memories }: { memories: Map<string, Memory> }) {
  return (
    <section>
      <div class="heading">
        <h2>Notes you know by ear</h2>
        <span>Missed ones turn up more often</span>
      </div>
      <Scale mode="minor" memories={memories} />
      <Scale mode="major" memories={memories} />
    </section>
  );
}

function Scale({ mode, memories }: { mode: Mode; memories: Map<string, Memory> }) {
  const key = { root: 60, mode };
  return (
    <>
      <h3>{mode === "minor" ? "In a minor key" : "In a major key"}</h3>
      <ul class="answers sounds">
        {SCALES[mode].map((step) => {
          const memory = memories.get(soundItem(key.root + step, key));
          return (
            <li key={step} class={soundClass(memory)}>
              <span>{degreeOf(key.root + step, key)}</span>
              <small>{soundWord(memory)}</small>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function soundClass(memory: Memory | undefined): string {
  if (memory === undefined) {
    return "untried";
  }
  return memory.streak > 0 ? "right" : "missed";
}

function soundWord(memory: Memory | undefined): string {
  if (memory === undefined) {
    return "Not heard yet";
  }
  if (memory.streak === 0) {
    return "Missed last time";
  }
  return memory.streak === 1 ? "Right last time" : `Right ${memory.streak} sessions running`;
}
