import { describe, expect, test } from "bun:test";
import { keyLesson } from "../../web/lib/key-lesson";
import { isInKey, type Key } from "../../web/lib/keys";
import {
  allow,
  isLessonOver,
  type Lesson,
  type LessonRun,
  lessonItem,
  levelsPassed,
  nextQuestion,
  type Question,
  reveal,
  startLesson,
} from "../../web/lib/lesson";
import { matchLesson } from "../../web/lib/match-lesson";
import { midiAt, STRINGS } from "../../web/lib/notes";
import type { Attempt } from "../../web/lib/review";
import { soundLesson } from "../../web/lib/sound-lesson";

const A_MINOR: Key = { root: 57, mode: "minor" };
const D_STRING = 3;

function ask(question: Partial<Question>): LessonRun {
  const full = { key: A_MINOR, target: 57, string: null, loop: [], ...question };
  return startLesson(0, [full, full]);
}

function play(lesson: Lesson, run: LessonRun, midis: number[]): LessonRun {
  return midis.reduce((now, midi) => {
    const question = now.questions[now.at];
    return question === undefined ? now : lesson.hear(now, question, midi);
  }, run);
}

function big(lesson: Lesson, run: LessonRun): string {
  const question = run.questions[run.at];
  return question === undefined ? "" : lesson.words(run, question).big;
}

describe("find one note", () => {
  const start = ask({ target: 57, string: D_STRING });

  test("says which way to go until it matches", () => {
    expect(big(matchLesson, play(matchLesson, start, [52]))).toBe("Go higher.");
    expect(big(matchLesson, play(matchLesson, start, [58]))).toBe("Close. A little lower.");
    expect(big(matchLesson, play(matchLesson, start, [45]))).toBe(
      "Right note, but an octave higher.",
    );
    const found = play(matchLesson, start, [52, 58, 57]);
    expect(found).toMatchObject({ done: true, results: [true] });
    expect(big(matchLesson, found)).toBe("A, fret 7 on the D string.");
  });

  test("names an open string plainly", () => {
    const run = play(matchLesson, ask({ target: 50, string: D_STRING }), [50]);
    expect(big(matchLesson, run)).toBe("D, the open D string.");
  });

  test("too many tries is a miss", () => {
    expect(play(matchLesson, start, [50, 51, 52, 53, 57]).results).toEqual([false]);
  });

  test("asks for notes that are on the string it names", () => {
    for (const { string, target } of matchLesson.questions(1, new Map(), Math.random)) {
      const open = midiAt({ string: string ?? 0, fret: 0 });
      expect(target - open).toBeGreaterThanOrEqual(0);
      expect(target - open).toBeLessThanOrEqual(10);
    }
    expect(STRINGS).toHaveLength(6);
  });
});

describe("find the key", () => {
  test("trying notes isn't an answer, but one played three times is", () => {
    const exploring = play(keyLesson, ask({}), [57, 60, 57, 62, 62]);
    expect(exploring).toMatchObject({ part: 0, results: [] });
    const wrong = play(keyLesson, exploring, [62]);
    expect(wrong.results).toEqual([false]);
    expect(big(keyLesson, wrong)).toBe("D fits this key, but it isn't home.");
  });

  test("home in any octave, then the third, settles it", () => {
    const home = play(keyLesson, ask({}), [45, 57, 45]);
    expect(home).toMatchObject({ part: 1, results: [] });
    const done = play(keyLesson, home, [57, 57, 57, 60, 60, 60]);
    expect(done).toMatchObject({ done: true, results: [true] });
    expect(big(keyLesson, done)).toBe("A minor.");
  });

  test("the wrong third is a miss, with another go", () => {
    const wrong = play(keyLesson, ask({}), [57, 57, 57, 61, 61, 61]);
    expect(wrong).toMatchObject({ done: false, results: [false] });
    expect(big(keyLesson, wrong)).toBe("It isn't major. Try the other one.");
    expect(play(keyLesson, wrong, [60, 60, 60]).results).toEqual([false]);
  });

  test("every loop stays in its key and ends at home", () => {
    for (const level of [0, 1]) {
      for (let i = 0; i < 40; i++) {
        for (const { key, loop } of keyLesson.questions(level, new Map(), Math.random)) {
          const notes = loop.flat().map((step) => key.root + step);
          expect(notes.every((midi) => isInKey(midi, key))).toBe(true);
          expect(loop.at(-1)?.[0]).toBe(-12);
          expect(loop[0]?.[0] === -12).toBe(level === 0);
        }
      }
    }
  });
});

describe("hear notes in a key", () => {
  test("only the first answer counts, in any octave", () => {
    const run = ask({ target: 64 });
    expect(play(soundLesson, run, [52]).results).toEqual([true]);
    const wrong = play(soundLesson, run, [60]);
    expect(big(soundLesson, wrong)).toBe("You played ♭3. It's higher.");
    expect(play(soundLesson, wrong, [64])).toMatchObject({ done: true, results: [false] });
  });

  test("every note asked for can be found on the neck it shows", () => {
    for (const level of [0, 1, 2]) {
      for (let i = 0; i < 40; i++) {
        const questions = soundLesson.questions(level, new Map(), Math.random);
        const run = { ...startLesson(level, questions), shown: true };
        for (const question of questions) {
          const places = STRINGS.flatMap((_, string) =>
            Array.from({ length: 13 }, (_unused, fret) => ({ string, fret })),
          );
          const kinds = places.map((place) => soundLesson.mark(run, question, place).kind);
          expect(kinds).toContain("here");
        }
      }
    }
  });
});

describe("lessons", () => {
  test("being shown the answer is a miss, and the run ends after the last question", () => {
    const shown = play(matchLesson, reveal(ask({ target: 57, string: D_STRING })), [57]);
    expect(shown).toMatchObject({ done: true, results: [false] });
    expect(allow(shown).results).toEqual([true]);
    const next = nextQuestion(shown);
    expect(next).toMatchObject({ at: 1, tried: [], shown: false, done: false });
    expect(isLessonOver(nextQuestion(next))).toBe(true);
    expect(nextQuestion(next).results).toEqual([false, false]);
  });

  test("8 in 10 right in one run passes a level", () => {
    const run = (name: string, right: number, length: number): Attempt[] =>
      Array.from({ length }, (_, i) => ({
        id: `${name}-${i}`,
        item: lessonItem("key", 1),
        session: 1,
        at: "2026-12-22T10:00:00Z",
        right: i < right,
        seconds: null,
      }));
    expect(levelsPassed([], "ear:key:", 5)).toBe(0);
    expect(levelsPassed([...run("a", 3, 5), ...run("b", 3, 5)], "ear:key:", 5)).toBe(0);
    expect(levelsPassed(run("a", 4, 5), "ear:key:", 5)).toBe(2);
  });
});
