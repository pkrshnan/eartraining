import { describe, expect, test } from "bun:test";
import { type Attempt, dueItems, remember, sessionAt } from "../../web/lib/review";

let count = 0;

function attempt(item: string, session: number, right: boolean, more: Partial<Attempt> = {}) {
  count += 1;
  const at = "2026-12-22T10:00:00.000Z";
  return { id: `a-${count}`, item, session, at, right, seconds: 2, ...more };
}

describe("review", () => {
  test("the gap grows 1, 2, 4, 8 sessions while it's right", () => {
    const attempts: Attempt[] = [];
    const gaps: number[] = [];
    let session = 1;
    for (let i = 0; i < 5; i++) {
      attempts.push(attempt("x", session, true));
      const due = remember(attempts).get("x")?.due ?? 0;
      gaps.push(due - session);
      session = due;
    }
    expect(gaps).toEqual([1, 2, 4, 8, 8]);
  });

  test("a miss brings it back next session", () => {
    const memories = remember([
      attempt("x", 1, true),
      attempt("x", 2, true),
      attempt("x", 4, false),
    ]);
    expect(memories.get("x")).toEqual({ streak: 0, due: 5, lastSession: 4 });
  });

  test("getting it right later in the same session doesn't undo the miss", () => {
    const memories = remember([attempt("x", 3, false), attempt("x", 3, true)]);
    expect(memories.get("x")?.due).toBe(4);
    expect(memories.get("x")?.streak).toBe(0);
  });

  test("overruling replaces the attempt", () => {
    const first = attempt("x", 1, false);
    expect(remember([first, { ...first, right: true }]).get("x")?.streak).toBe(1);
  });

  test("misses come first, then the longest overdue", () => {
    const memories = remember([
      attempt("later", 5, true),
      attempt("sooner", 1, true),
      attempt("missed", 5, false),
      attempt("not yet", 6, true),
    ]);
    expect(dueItems(memories, 6)).toEqual(["missed", "sooner", "later"]);
  });

  test("a break of a few hours starts a new session", () => {
    const attempts = [attempt("x", 3, true)];
    expect(sessionAt([], new Date())).toBe(1);
    expect(sessionAt(attempts, new Date("2026-12-22T11:00:00Z"))).toBe(3);
    expect(sessionAt(attempts, new Date("2026-12-24T10:00:00Z"))).toBe(4);
  });
});
