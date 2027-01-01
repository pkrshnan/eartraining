import { describe, expect, test } from "bun:test";
import {
  advance,
  firstAnswers,
  hearNote,
  isAnswered,
  isOver,
  itemOf,
  newPrompts,
  nextPitch,
  overrule,
  placesOf,
  reviewPrompts,
  show,
  skip,
  startRun,
  testPrompts,
} from "../../web/lib/find";
import type { Memory } from "../../web/lib/review";

const LOW_E = 5;
const C = 0;
const C_ON_LOW_E = 48;

describe("find it", () => {
  test("knows where notes are", () => {
    expect(placesOf({ string: LOW_E, pitch: C })).toEqual([{ string: LOW_E, fret: 8 }]);
    expect(placesOf({ string: LOW_E, pitch: 4 }).map(({ fret }) => fret)).toEqual([0, 12]);
  });

  test("the test asks for two different naturals on every string", () => {
    const prompts = testPrompts(Math.random);
    expect(new Set(prompts.map(itemOf)).size).toBe(12);
    for (let string = 0; string < 6; string++) {
      expect(prompts.filter((prompt) => prompt.string === string)).toHaveLength(2);
    }
    expect(prompts.every(({ pitch }) => [0, 2, 4, 5, 7, 9, 11].includes(pitch))).toBe(true);
  });

  test("right means found within 3 seconds", () => {
    const run = startRun("new", newPrompts(C));
    expect(hearNote(run, C_ON_LOW_E, 2.1).answers[0]?.right).toBe(true);
    expect(hearNote(run, C_ON_LOW_E, 5).answers[0]).toMatchObject({ right: false, seconds: 5 });
  });

  test("a wrong note is reported and the prompt stays", () => {
    const run = hearNote(startRun("new", newPrompts(C)), 47, 1);
    expect(run.wrong).toBe(47);
    expect(isAnswered(run)).toBe(false);
    expect(hearNote(run, C_ON_LOW_E, 2).answers[0]?.right).toBe(true);
  });

  test("the right name in the wrong octave isn't on that string", () => {
    expect(hearNote(startRun("new", newPrompts(C)), 60, 1).wrong).toBe(60);
  });

  test("finding it after being shown is a miss", () => {
    const run = hearNote(show(startRun("new", newPrompts(C))), C_ON_LOW_E, 1);
    expect(run.answers[0]).toMatchObject({ right: false, seconds: null });
  });

  test("a missed note comes round once more, but not in the test", () => {
    const one = [{ string: LOW_E, pitch: C }];
    const again = advance(skip(startRun("review", one)));
    expect(isOver(again)).toBe(false);
    const done = advance(skip(again));
    expect(isOver(done)).toBe(true);
    expect(done.answers).toHaveLength(2);
    expect(firstAnswers(done)).toHaveLength(1);
    expect(isOver(advance(skip(startRun("test", one))))).toBe(true);
  });

  test("nothing counts while an answer is on screen", () => {
    const answered = skip(startRun("new", newPrompts(C)));
    expect(hearNote(answered, 45, 1)).toBe(answered);
    expect(skip(answered)).toBe(answered);
  });

  test("overruling flips the last answer", () => {
    const run = overrule(skip(startRun("new", newPrompts(C))));
    expect(run.answers[0]?.right).toBe(true);
    const moved = overrule(advance(skip(startRun("new", newPrompts(C)))));
    expect(moved.prompts).toHaveLength(6);
    expect(moved.at).toBe(1);
  });

  test("new notes come one at a time, and review asks for what is due", () => {
    const known: Memory = { streak: 1, due: 3, lastSession: 1 };
    const memories = new Map(newPrompts(C).map((prompt) => [itemOf(prompt), known]));
    expect(nextPitch(new Map())).toBe(C);
    expect(nextPitch(memories)).toBe(5);
    memories.set("lick:slide", known);
    expect(reviewPrompts(memories, 2)).toEqual([]);
    expect(reviewPrompts(memories, 3)).toEqual(newPrompts(C));
  });
});
