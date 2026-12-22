// Serves the app on this computer only, and saves practice results under `data/`.

import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import index from "../web/index.html";
import { addAttempt, parseAttempt, readAttempts } from "./attempts";

export interface Options {
  port: number;
  dataPath: string;
}

const CHECK_ID = /^\d{8}-\d{6}$/;
const CLIP_NAME = /^s[1-6]-f\d{2}-try\d{1,3}$/;
const MAX_BODY_BYTES = 2_000_000;

export async function createServer({ port, dataPath }: Options) {
  const worklet = await buildWorklet();
  return Bun.serve({
    hostname: "127.0.0.1",
    port,
    maxRequestBodySize: MAX_BODY_BYTES,
    routes: {
      "/": index,
      "/capture-worklet.js": () =>
        new Response(worklet, { headers: { "content-type": "text/javascript" } }),
      "/api/attempts": {
        GET: async (request) =>
          isLocal(request)
            ? Response.json(await readAttempts(dataPath))
            : new Response("Forbidden", { status: 403 }),
        POST: (request) => saveAttempt(request, dataPath),
      },
      "/api/checks/:id": {
        PUT: (request) =>
          save(request, "application/json", CHECK_ID.test(request.params.id), () =>
            join(dataPath, "checks", request.params.id, "check.json"),
          ),
      },
      "/api/checks/:id/clips/:name": {
        PUT: (request) => {
          const { id, name } = request.params;
          const valid = CHECK_ID.test(id) && CLIP_NAME.test(name);
          return save(request, "audio/wav", valid, () =>
            join(dataPath, "checks", id, `${name}.wav`),
          );
        },
      },
    },
    fetch: () => new Response("Not found", { status: 404 }),
  });
}

async function saveAttempt(request: Request, dataPath: string): Promise<Response> {
  if (!isFromApp(request)) {
    return new Response("Forbidden", { status: 403 });
  }
  const attempt = parseAttempt(await request.json().catch(() => null));
  if (attempt === null) {
    return new Response("Bad request", { status: 400 });
  }
  await addAttempt(dataPath, attempt);
  return new Response(null, { status: 204 });
}

async function save(
  request: Request,
  type: string,
  validName: boolean,
  path: () => string,
): Promise<Response> {
  if (!isFromApp(request)) {
    return new Response("Forbidden", { status: 403 });
  }
  if (!validName || request.headers.get("content-type") !== type) {
    return new Response("Bad request", { status: 400 });
  }
  const file = path();
  await mkdir(join(file, ".."), { recursive: true });
  await Bun.write(file, await request.arrayBuffer());
  return new Response(null, { status: 204 });
}

/** Other websites open in the browser must not be able to write files here. */
function isFromApp(request: Request): boolean {
  const { host, protocol } = new URL(request.url);
  return isLocal(request) && request.headers.get("origin") === `${protocol}//${host}`;
}

/** A website can point its own name at this computer, so the name asked for is checked too. */
function isLocal(request: Request): boolean {
  const { hostname } = new URL(request.url);
  return hostname === "localhost" || hostname === "127.0.0.1";
}

async function buildWorklet(): Promise<string> {
  const built = await Bun.build({
    entrypoints: [join(import.meta.dir, "../web/audio/capture-worklet.ts")],
    target: "browser",
  });
  const file = built.outputs[0];
  if (file === undefined) {
    throw new Error("The audio worklet did not build");
  }
  return file.text();
}
