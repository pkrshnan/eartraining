import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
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

  test("refuses other websites and odd names", async () => {
    const path = "/api/checks/20261222-153000";
    const elsewhere = await put(path, "application/json", "{}", "https://example.com");
    expect(elsewhere.status).toBe(403);
    expect((await put("/api/checks/..%2F..%2Fx", "application/json", "{}")).status).toBe(400);
    expect((await put(path, "text/plain", "{}")).status).toBe(400);
  });
});
