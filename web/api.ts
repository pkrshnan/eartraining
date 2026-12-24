// Loads and saves practice results through the app's own server.

import type { Delay } from "./audio/measure-delay";
import { atBase } from "./lib/base";
import type { Result } from "./lib/check";
import type { Attempt } from "./lib/review";

export interface SavedCheck {
  input: string;
  sampleRate: number;
  browser: string;
  noiseDb: number;
  delay: Delay | null;
  /** Milliseconds from picking a string to being sure of the note, for each note heard. */
  recogniseMs: number[];
  results: Result[];
}

export async function saveCheck(id: string, check: SavedCheck): Promise<void> {
  await send(`/api/checks/${id}`, "application/json", JSON.stringify(check));
}

export async function saveClip(id: string, name: string, wav: ArrayBuffer): Promise<void> {
  await send(`/api/checks/${id}/clips/${name}`, "audio/wav", wav);
}

export async function loadAttempts(): Promise<Attempt[]> {
  const response = await fetch(atBase("/api/attempts"));
  if (!response.ok) {
    throw new Error(`Loading failed: ${response.status}`);
  }
  return response.json();
}

export async function saveAttempt(attempt: Attempt): Promise<void> {
  await send("/api/attempts", "application/json", JSON.stringify(attempt), "POST");
}

async function send(url: string, type: string, body: BodyInit, method = "PUT"): Promise<void> {
  const response = await fetch(atBase(url), { method, headers: { "content-type": type }, body });
  if (!response.ok) {
    throw new Error(`Saving failed: ${response.status}`);
  }
}
