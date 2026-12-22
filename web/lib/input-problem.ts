// Says what went wrong with an audio input and what to do about it.

const PROBLEMS = new Map([
  [
    "NotAllowedError",
    "The browser blocked the input. Click the microphone icon in the address bar to allow it.",
  ],
  ["NotFoundError", "No audio input was found. Check that the Scarlett is plugged in."],
  ["NotReadableError", "Another program is using the input. Close it and connect again."],
  ["OverconstrainedError", "That input is no longer there. Connect again to choose another."],
]);

export function inputProblem(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  const details = error instanceof Error ? error.message : String(error);
  return PROBLEMS.get(name) ?? `The input could not be opened: ${details}`;
}
