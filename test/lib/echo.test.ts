import { describe, expect, test } from "bun:test";
import {
  countAsRight,
  degreeOf,
  type EchoRun,
  firstWrong,
  hearEcho,
  isEchoOver,
  LEVELS,
  levelFrom,
  listen,
  makePhrase,
  nextPhrase,
  phraseItem,
  phraseOf,
  ROOT,
  startEcho,
  weakSounds,
} from "../../web/lib/echo";
import type { Attempt } from "../../web/lib/review";

function playAll(run: EchoRun, midis: number[]): EchoRun {
  return midis.reduce(hearEcho, listen(run));
}

function runOf(phrase: number[]): EchoRun {
  return { ...startEcho(0, []), phrases: [phrase, phrase] };
}

describe("echo it", () => {
  test("names notes by their place in the key", () => {
    expect([57, 60, 64, 69, 55].map(degreeOf)).toEqual(["1", "♭3", "5", "1", "♭7"]);
  });

  test("phrases use the level's notes and never repeat one straight away", () => {
    for (const level of LEVELS) {
      for (let i = 0; i < 200; i++) {
        const phrase = makePhrase(level, [], Math.random);
        expect(phrase).toHaveLength(level.notes);
        expect(phrase.every((midi) => level.steps.includes(midi - ROOT))).toBe(true);
        expect(phrase.every((midi, n) => midi !== phrase[n - 1])).toBe(true);
      }
    }
  });

  test("even the easiest phrases can't be predicted from the last one", () => {
    const { phrases } = startEcho(0, [], Math.random);
    const longer = Array.from({ length: 20 }, () => startEcho(0, []).phrases).flat();
    expect(new Set(longer.map(String)).size).toBeGreaterThan(2);
    expect(phrases.every((phrase, i) => String(phrase) !== String(phrases[i - 1]))).toBe(true);
  });

  test("notes missed before turn up more often", () => {
    const level = LEVELS[3] ?? LEVELS[0];
    const count = (focus: number[]) =>
      Array.from({ length: 400 }, () => (level ? makePhrase(level, focus, Math.random) : []))
        .flat()
        .filter((midi) => midi === ROOT + 5).length;
    expect(count([5])).toBeGreaterThan(count([]) * 1.4);
  });

  test("the right notes in order are right, in any octave", () => {
    const run = runOf([57, 60, 64]);
    expect(playAll(run, [57, 60, 64]).phase).toBe("right");
    expect(playAll(run, [45, 48, 52]).phase).toBe("right");
    expect(playAll(run, [57, 48, 64]).phase).toBe("wrong");
  });

  test("points at the first wrong note", () => {
    const run = playAll(runOf([64, 62, 60, 57]), [64, 62, 59, 57]);
    expect(run.phase).toBe("wrong");
    expect(firstWrong(run, phraseOf(run))).toBe(2);
  });

  test("only the first try counts, unless the app misheard", () => {
    const wrong = playAll(runOf([57, 60]), [57, 62]);
    expect(playAll(wrong, [57, 60])).toMatchObject({ phase: "right", results: [false] });
    expect(countAsRight(wrong)).toMatchObject({ phase: "right", results: [true] });
  });

  test("moving on without playing is a miss, and the run ends after the last phrase", () => {
    const after = nextPhrase(listen(runOf([57, 60])));
    expect(after.results).toEqual([false]);
    expect(isEchoOver(after)).toBe(false);
    expect(isEchoOver(nextPhrase(after))).toBe(true);
  });

  test("8 of 10 in one run opens the next level", () => {
    const attempts = (run: string, level: number, right: number): Attempt[] =>
      Array.from({ length: 10 }, (_, i) => ({
        id: `${run}-${i}`,
        item: phraseItem(level),
        session: 1,
        at: "2026-12-22T10:00:00Z",
        right: i < right,
        seconds: null,
      }));
    expect(levelFrom([])).toBe(0);
    expect(levelFrom([...attempts("a", 0, 7), ...attempts("b", 0, 7)])).toBe(0);
    expect(levelFrom(attempts("a", 0, 8))).toBe(1);
    expect(levelFrom(attempts("a", LEVELS.length - 1, 10))).toBe(LEVELS.length - 1);
  });

  test("knows which sounds were missed", () => {
    const missed = { streak: 0, due: 2, lastSession: 1 };
    const known = { streak: 2, due: 5, lastSession: 1 };
    const memories = new Map([
      ["sound:minor:3", missed],
      ["sound:minor:7", known],
      ["note:6:0", missed],
    ]);
    expect(weakSounds(memories)).toEqual([3]);
  });
});
