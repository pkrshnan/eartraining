// The notes of a key as things to remember by ear, shared by the lessons that practise them.

import { type Key, type Mode, stepOf } from "./keys";
import type { Memory } from "./review";

/** Such as "sound:minor:3" for ♭3 in a minor key. */
export function soundItem(midi: number, key: Key): string {
  return `sound:${key.mode}:${stepOf(midi, key)}`;
}

/** The notes to work on more: those missed when last heard, in semitones above home. */
export function weakSounds(memories: Map<string, Memory>, mode: Mode): number[] {
  const prefix = `sound:${mode}:`;
  return [...memories]
    .filter(([item, { streak }]) => item.startsWith(prefix) && streak === 0)
    .map(([item]) => Number(item.slice(prefix.length)));
}
