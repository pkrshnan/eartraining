// Spaced repetition. Every attempt is kept, and what you know is worked out from them each time,
// so the rules can change later without losing anything.

export interface Attempt {
  /** The same id again replaces the earlier attempt, for when you overrule the app. */
  id: string;
  /** What was practised, such as "note:6:C" for C on the 6th string. */
  item: string;
  session: number;
  /** When, as an ISO date. */
  at: string;
  right: boolean;
  /** Time taken, or null if it was never found. */
  seconds: number | null;
}

export interface Memory {
  /** How many sessions it has been right in a row. */
  streak: number;
  /** The session it should come back in. */
  due: number;
  lastSession: number;
}

/** Sessions until it comes back, after being right once, twice and so on. */
const GAPS = [1, 2, 4, 8];
const NEW_SESSION_HOURS = 4;

/** Practice after a long enough break is a new session. The first is number 1. */
export function sessionAt(attempts: Attempt[], now: Date): number {
  const last = attempts.at(-1);
  if (last === undefined) {
    return 1;
  }
  const hours = (now.getTime() - new Date(last.at).getTime()) / 3_600_000;
  return last.session + (hours >= NEW_SESSION_HOURS ? 1 : 0);
}

export function remember(attempts: Attempt[]): Map<string, Memory> {
  const latest = new Map(attempts.map((attempt) => [attempt.id, attempt]));
  const memories = new Map<string, Memory>();
  for (const attempt of latest.values()) {
    memories.set(attempt.item, after(memories.get(attempt.item), attempt));
  }
  return memories;
}

/** Only the first try of a session can lengthen the gap: a repeat minutes later proves little. */
function after(before: Memory | undefined, { right, session }: Attempt): Memory {
  if (!right) {
    return { streak: 0, due: session + 1, lastSession: session };
  }
  if (before?.lastSession === session) {
    return before;
  }
  const streak = (before?.streak ?? 0) + 1;
  const gap = GAPS[Math.min(streak, GAPS.length) - 1] ?? 1;
  return { streak, due: session + gap, lastSession: session };
}

/** What to review this session: earlier misses first, then the longest overdue. */
export function dueItems(memories: Map<string, Memory>, session: number): string[] {
  return [...memories]
    .filter(([, { due }]) => due <= session)
    .sort(([, a], [, b]) => Number(a.streak > 0) - Number(b.streak > 0) || a.due - b.due)
    .map(([item]) => item);
}
