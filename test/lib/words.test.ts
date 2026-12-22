import { expect, test } from "bun:test";
import { placesLine, tuningLine } from "../../web/lib/words";

test("says which way to turn the peg", () => {
  expect(tuningLine(-1.4)).toBe("In tune");
  expect(tuningLine(-38)).toBe("38 cents flat. Tighten the string.");
  expect(tuningLine(210)).toBe("About 2 frets sharp. Loosen the string.");
});

test("counts the places a note is found", () => {
  expect(placesLine(57)).toBe("A3 is in 3 places up to fret 12.");
  expect(placesLine(40)).toBe("E2 is in 1 place up to fret 12.");
  expect(placesLine(80)).toBe("G♯5 isn't between the open strings and fret 12.");
});
