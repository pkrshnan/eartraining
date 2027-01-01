import { describe, expect, test } from "bun:test";
import {
  countAsRight,
  type EchoRun,
  firstWrong,
  hearEcho,
  isEchoOver,
  LEVELS,
  listen,
  makePhrase,
  nextPhrase,
  phraseOf,
  startEcho,
} from "../../web/lib/echo";
import { degreeOf, type Key } from "../../web/lib/keys";
import { weakSounds } from "../../web/lib/sounds";

const ROOT = 57;
const A_MINOR: Key = { root: ROOT, mode: "minor" };

function playAll(run: EchoRun, midis: number[]): EchoRun {
  return midis.reduce(hearEcho, listen(run));
}

function runOf(phrase: number[]): EchoRun {
  return { ...startEcho(0, A_MINOR, [], Math.random), phrases: [phrase, phrase] };
}

describe("echo it", () => {
  test("names notes by their place in the key", () => {
    expect([57, 60, 64, 69, 55].map((midi) => degreeOf(midi, A_MINOR))).toEqual([
      "1",
      "♭3",
      "5",
      "1",
      "♭7",
    ]);
  });

  test("phrases use the level's notes and never repeat one straight away", () => {
    for (const level of LEVELS) {
      for (let i = 0; i < 200; i++) {
        const phrase = makePhrase(level, ROOT, [], Math.random);
        expect(phrase).toHaveLength(level.notes);
        expect(phrase.every((midi) => level.steps.includes(midi - ROOT))).toBe(true);
        expect(phrase.every((midi, n) => midi !== phrase[n - 1])).toBe(true);
      }
    }
  });

  test("even the easiest phrases can't be predicted from the last one", () => {
    const { phrases } = startEcho(0, A_MINOR, [], Math.random);
    const longer = Array.from(
      { length: 20 },
      () => startEcho(0, A_MINOR, [], Math.random).phrases,
    ).flat();
    expect(new Set(longer.map(String)).size).toBeGreaterThan(2);
    expect(phrases.every((phrase, i) => String(phrase) !== String(phrases[i - 1]))).toBe(true);
  });

  test("notes missed before turn up more often", () => {
    const level = LEVELS[3] ?? LEVELS[0];
    const count = (focus: number[]) =>
      Array.from({ length: 400 }, () => (level ? makePhrase(level, ROOT, focus, Math.random) : []))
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

  test("a run starts by finding home, in any octave", () => {
    const start = startEcho(0, A_MINOR, [], Math.random);
    expect(hearEcho(start, 60)).toMatchObject({ phase: "home", notHome: 60 });
    expect(hearEcho(start, 45).phase).toBe("playing");
  });

  test("knows which sounds were missed", () => {
    const missed = { streak: 0, due: 2, lastSession: 1 };
    const known = { streak: 2, due: 5, lastSession: 1 };
    const memories = new Map([
      ["sound:minor:3", missed],
      ["sound:minor:7", known],
      ["note:6:0", missed],
    ]);
    expect(weakSounds(memories, "minor")).toEqual([3]);
  });
});
