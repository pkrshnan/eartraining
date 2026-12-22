// Keeps every practice attempt, one JSON object per line. Lines are only ever added.

import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { Attempt } from "../web/lib/review";

const FILE = "attempts.jsonl";

export async function readAttempts(dataPath: string): Promise<Attempt[]> {
  const file = Bun.file(join(dataPath, FILE));
  if (!(await file.exists())) {
    return [];
  }
  const lines = (await file.text()).split("\n").filter((line) => line !== "");
  return lines.map((line) => JSON.parse(line) as Attempt);
}

export async function addAttempt(dataPath: string, attempt: Attempt): Promise<void> {
  await mkdir(dataPath, { recursive: true });
  await appendFile(join(dataPath, FILE), `${JSON.stringify(attempt)}\n`);
}

/** Checks something sent by the page, and drops any extra fields. Null if it isn't an attempt. */
export function parseAttempt(value: unknown): Attempt | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const { id, item, session, at, right, seconds } = value as Record<string, unknown>;
  const valid =
    isShortText(id) &&
    isShortText(item) &&
    Number.isInteger(session) &&
    typeof at === "string" &&
    !Number.isNaN(Date.parse(at)) &&
    typeof right === "boolean" &&
    (seconds === null || Number.isFinite(seconds));
  return valid ? ({ id, item, session, at, right, seconds } as Attempt) : null;
}

function isShortText(value: unknown): boolean {
  return typeof value === "string" && value.length > 0 && value.length <= 80;
}
