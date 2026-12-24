import { expect, spyOn, test } from "bun:test";
import { basePath } from "../../web/lib/base";
import { tickHabit } from "../../web/lib/habit";

test("the base is the path without its last slash", () => {
  expect(["/", "/ear", "/ear/"].map(basePath)).toEqual(["", "/ear", "/ear"]);
});

test("ticks the habit only beside dashboardify, and never gets in the way", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => undefined);
  const asked: string[] = [];
  const answer = (status: number) => (url: string) => {
    asked.push(url);
    return Promise.resolve(new Response(null, { status }));
  };
  await tickHabit("/", answer(200));
  expect(asked).toEqual([]);
  await tickHabit("/ear/", answer(200));
  expect(asked).toEqual(["/v1/habits/guitar:mark"]);
  expect(warn).not.toHaveBeenCalled();
  await tickHabit("/ear", answer(404));
  await tickHabit("/ear", () => Promise.reject(new Error("offline")));
  expect(warn).toHaveBeenCalledTimes(2);
  warn.mockRestore();
});
