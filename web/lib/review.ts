import type { Attempt } from "../../src/attempt";

export type { Attempt };

export interface Memory {
  streak: number;
  due: number;
  lastSession: number;
}

const GAPS = [1, 2, 4, 8];
const NEW_SESSION_HOURS = 4;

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

export function dueItems(memories: Map<string, Memory>, session: number): string[] {
  return [...memories]
    .filter(([, { due }]) => due <= session)
    .sort(([, a], [, b]) => Number(a.streak > 0) - Number(b.streak > 0) || a.due - b.due)
    .map(([item]) => item);
}
