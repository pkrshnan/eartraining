// Saves check results and recordings through the local server. Nothing leaves this computer.

import type { Delay } from "./audio/measure-delay";
import type { Result } from "./lib/check";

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

async function send(url: string, type: string, body: BodyInit): Promise<void> {
  const response = await fetch(url, { method: "PUT", headers: { "content-type": type }, body });
  if (!response.ok) {
    throw new Error(`Saving failed: ${response.status}`);
  }
}
