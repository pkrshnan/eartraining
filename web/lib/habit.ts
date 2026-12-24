// Ticks the Guitar habit in dashboardify, when the two are served from the same address. Your
// Tailscale sign-in covers both, so no password or token is needed here.

import { basePath } from "./base";

const HABIT = "/v1/habits/guitar:mark";

/** Ticking a day twice is one tick, so every finished run can do it. */
export async function tickHabit(
  pathname = location.pathname,
  send: (url: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<void> {
  if (basePath(pathname) === "") {
    return;
  }
  const headers = { "content-type": "application/json" };
  const body = JSON.stringify({ done: true });
  const response = await send(HABIT, { method: "POST", headers, body }).catch(() => null);
  if (!response?.ok) {
    console.warn(`The Guitar habit wasn't ticked: ${response?.status ?? "no answer"}`);
  }
}
