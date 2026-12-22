import { describe, expect, test } from "bun:test";
import {
  allPositions,
  type Check,
  hear,
  mistake,
  placeName,
  retryWrong,
  score,
  skip,
  startCheck,
} from "../../web/lib/check";
import { fullName, midiAt, nearestNote } from "../../web/lib/notes";

const note = (midi: number) => ({ midi, cents: 0 });
const playAll = (check: Check, midis: number[]) => midis.map(note).reduce(hear, check);

describe("notes", () => {
  test("names pitches the way guitarists do", () => {
    expect(fullName(40)).toBe("E2");
    expect(fullName(60)).toBe("C4");
    expect(fullName(midiAt({ string: 3, fret: 3 }))).toBe("F3");
  });

  test("finds the nearest note and its error", () => {
    expect(nearestNote(440)).toEqual({ midi: 69, cents: 0 });
    expect(nearestNote(84).midi).toBe(40);
    expect(nearestNote(84).cents).toBeCloseTo(33.2, 0);
  });
});

describe("guitar check", () => {
  test("asks for all 78 frets from the open low E", () => {
    expect(allPositions()).toHaveLength(78);
    expect(startCheck().queue[0]).toEqual({ string: 5, fret: 0 });
  });

  test("a right note moves on", () => {
    const check = playAll(startCheck(), [40, 41]);
    expect(check.queue[0]).toEqual({ string: 5, fret: 2 });
    expect(score(check)).toEqual({ right: 2, checked: 2 });
  });

  test("a slip can be corrected", () => {
    const slipped = playAll(startCheck(), [43]);
    expect(slipped.queue[0]?.fret).toBe(0);
    expect(slipped.wrong).toBe(43);
    expect(score(playAll(slipped, [40]))).toEqual({ right: 1, checked: 1 });
  });

  test("the same wrong note twice is recorded and moves on", () => {
    const check = playAll(startCheck(), [52, 52]);
    expect(check.queue[0]?.fret).toBe(1);
    expect(score(check)).toEqual({ right: 0, checked: 1 });
  });

  test("the last note still ringing isn't a mistake", () => {
    const check = playAll(startCheck(), [40, 40, 40]);
    expect(check.queue[0]?.fret).toBe(1);
    expect(check.wrong).toBeNull();
  });

  test("a skipped fret isn't scored", () => {
    expect(score(skip(startCheck()))).toEqual({ right: 0, checked: 0 });
  });

  test("wrong frets can be tried again before carrying on", () => {
    const again = retryWrong(playAll(startCheck(), [40, 53, 53, 42]));
    expect(again.queue.slice(0, 2).map((position) => position.fret)).toEqual([1, 3]);
    expect(score(again)).toEqual({ right: 2, checked: 2 });
  });

  test("ignores notes once everything is checked", () => {
    const done = playAll(startCheck(), allPositions().map(midiAt));
    expect(score(done)).toEqual({ right: 78, checked: 78 });
    expect(hear(done, note(40))).toBe(done);
  });

  test("describes places and mistakes in words", () => {
    expect(placeName({ string: 3, fret: 3 })).toBe("the D string, fret 3");
    expect(placeName({ string: 5, fret: 0 })).toBe("the open low E string");
    expect(mistake({ string: 5, fret: 1 }, 53)).toBe("an octave high");
    expect(mistake({ string: 5, fret: 1 }, 43)).toBe("as G2 instead of F");
  });
});
