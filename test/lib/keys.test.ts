import { describe, expect, test } from "bun:test";
import { keyName, type Mode, nameIn, SCALES } from "../../web/lib/keys";

function spell(root: number, mode: Mode): string {
  const key = { root, mode };
  return SCALES[mode].map((step) => nameIn(key, root + step)).join(" ");
}

describe("keys", () => {
  test("spell their notes with each letter once", () => {
    expect(spell(57, "minor")).toBe("A B C D E F G");
    expect(spell(58, "minor")).toBe("B♭ C D♭ E♭ F G♭ A♭");
    expect(spell(56, "minor")).toBe("G♯ A♯ B C♯ D♯ E F♯");
    expect(spell(59, "major")).toBe("B C♯ D♯ E F♯ G♯ A♯");
    expect(spell(56, "major")).toBe("A♭ B♭ C D♭ E♭ F G");
  });

  test("every key the app uses avoids double sharps and flats", () => {
    for (let root = 55; root <= 60; root++) {
      for (const mode of ["minor", "major"] as const) {
        const letters = spell(root, mode).split(" ");
        expect(new Set(letters.map((name) => name.charAt(0))).size).toBe(7);
        expect(letters.every((name) => /^[A-G][♯♭]?$/.test(name))).toBe(true);
      }
    }
  });

  test("have names", () => {
    expect(keyName({ root: 56, mode: "major" })).toBe("A♭ major");
    expect(nameIn({ root: 57, mode: "minor" }, 61)).toBe("C♯");
  });
});
