import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readAttempts } from "../src/attempts";
import { createServer } from "../src/server";

let dataPath: string;
let server: Awaited<ReturnType<typeof createServer>>;
let origin: string;

beforeAll(async () => {
  dataPath = await mkdtemp(join(tmpdir(), "eartraining-"));
  server = await createServer({ port: 0, dataPath });
  origin = `http://localhost:${server.port}`;
});

afterAll(async () => {
  await server.stop(true);
  await rm(dataPath, { recursive: true });
});

function put(path: string, type: string, body: string, from = origin): Promise<Response> {
  return fetch(origin + path, {
    method: "PUT",
    headers: { "content-type": type, origin: from },
    body,
  });
}

describe("server", () => {
  test("serves the page and the audio worklet", async () => {
    expect((await fetch(origin)).headers.get("content-type")).toContain("text/html");
    const worklet = await (await fetch(`${origin}/capture-worklet.js`)).text();
    expect(worklet).toContain("registerProcessor");
  });

  test("saves a check and its recordings", async () => {
    const id = "20261222-153000";
    expect((await put(`/api/checks/${id}`, "application/json", "{}")).status).toBe(204);
    const clip = `/api/checks/${id}/clips/s6-f01-try1`;
    expect((await put(clip, "audio/wav", "RIFF")).status).toBe(204);
    const files = await readdir(join(dataPath, "checks", id));
    expect(files.sort()).toEqual(["check.json", "s6-f01-try1.wav"]);
  });

  test("keeps every attempt, in order", async () => {
    const attempt = { item: "note:6:F♯", session: 1, at: "2026-12-22T10:00:00Z", right: true };
    const send = (body: unknown, from = origin) =>
      fetch(`${origin}/api/attempts`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: from },
        body: JSON.stringify(body),
      });
    expect(await (await fetch(`${origin}/api/attempts`)).json()).toEqual([]);
    const first = { ...attempt, id: "run-0", seconds: 1.5 };
    const second = { ...attempt, id: "run-1", seconds: null, right: false };
    expect((await send({ ...first, extra: "dropped" })).status).toBe(204);
    expect((await send(second)).status).toBe(204);
    expect((await send({ ...first, session: "one" })).status).toBe(400);
    expect((await send(first, "https://example.com")).status).toBe(403);
    expect(await (await fetch(`${origin}/api/attempts`)).json()).toEqual([first, second]);
  });

  test("refuses other websites and odd names", async () => {
    const path = "/api/checks/20261222-153000";
    const elsewhere = await put(path, "application/json", "{}", "https://example.com");
    expect(elsewhere.status).toBe(403);
    expect((await put("/api/checks/..%2F..%2Fx", "application/json", "{}")).status).toBe(400);
    expect((await put(path, "text/plain", "{}")).status).toBe(400);
  });
});

describe("behind a proxy, under a path", () => {
  const publicUrl = new URL("https://server.example/ear");
  let hosted: Awaited<ReturnType<typeof createServer>>;
  let address: string;

  beforeAll(async () => {
    hosted = await createServer({ port: 0, dataPath: join(dataPath, "hosted"), publicUrl });
    address = `http://127.0.0.1:${hosted.port}`;
  });

  afterAll(() => hosted.stop(true));

  /** What a proxy passes on: the path without /ear, and the name people asked for. */
  function ask(path: string, host = "server.example", init: RequestInit = {}): Promise<Response> {
    return fetch(address + path, { ...init, headers: { host, ...init.headers } });
  }

  test("the page asks for its files under the path", async () => {
    const page = await ask("/");
    expect(page.headers.get("cache-control")).toBe("no-cache");
    const files = [...(await page.text()).matchAll(/(?:src|href)="(\/[^"]+)"/g)].map(
      ([, at]) => at,
    );
    expect(files).toHaveLength(2);
    for (const file of files) {
      expect(file).toStartWith("/ear/");
      // Twice, as the same file is sent to every visitor.
      for (const _ of [1, 2]) {
        const response = await ask(file?.slice("/ear".length) ?? "");
        expect(response.status).toBe(200);
        expect((await response.text()).length).toBeGreaterThan(1000);
      }
    }
    expect((await ask("/nothing.js")).status).toBe(404);
  });

  test("answers to its public name and no other", async () => {
    expect((await ask("/api/attempts")).status).toBe(200);
    expect((await ask("/api/attempts", "elsewhere.example")).status).toBe(403);
    const save = (origin: string) =>
      ask("/api/checks/20261222-153000", undefined, {
        method: "PUT",
        headers: { "content-type": "application/json", origin },
        body: "{}",
      });
    expect((await save("https://server.example")).status).toBe(204);
    expect((await save("https://elsewhere.example")).status).toBe(403);
    expect((await save("null")).status).toBe(403);
  });
});

test("a damaged line loses only itself, and the next answer starts a new line", async () => {
  const folder = join(dataPath, "damaged");
  const attempt = { id: "a", item: "note:6:0", session: 1, at: "2026-12-22T10:00:00Z" };
  const good = JSON.stringify({ ...attempt, right: true, seconds: null });
  await Bun.write(join(folder, "attempts.jsonl"), `${good}\n{"id":"b","it`);
  const other = await createServer({ port: 0, dataPath: folder });
  await fetch(`http://localhost:${other.port}/api/attempts`, {
    method: "POST",
    headers: { origin: `http://localhost:${other.port}` },
    body: good,
  });
  await other.stop(true);
  expect(await readAttempts(folder)).toHaveLength(2);
});
