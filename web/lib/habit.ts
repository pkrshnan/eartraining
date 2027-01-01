import { markHabit } from "../api";
import { basePath } from "./base";

// why: Tailscale sign-in covers dashboardify too, so no token is needed
const HABIT = "/v1/habits/guitar:mark";

export async function tickHabit(
  pathname = location.pathname,
  send: (url: string, init: RequestInit) => Promise<Response> = markHabit,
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
