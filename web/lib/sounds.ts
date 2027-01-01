import { type Key, type Mode, stepOf } from "./keys";
import type { Memory } from "./review";

export function soundItem(midi: number, key: Key): string {
  return `sound:${key.mode}:${stepOf(midi, key)}`;
}

export function weakSounds(memories: Map<string, Memory>, mode: Mode): number[] {
  const prefix = `sound:${mode}:`;
  return [...memories]
    .filter(([item, { streak }]) => item.startsWith(prefix) && streak === 0)
    .map(([item]) => Number(item.slice(prefix.length)));
}
