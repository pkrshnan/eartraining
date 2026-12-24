// Serves the app and saves practice results. It answers only to this computer's own address, and
// to `publicUrl` when a proxy such as Tailscale Serve puts it at one.

import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import index from "../web/index.html";
import { addAttempt, endLastLine, parseAttempt, readAttempts } from "./attempts";
import { buildPage } from "./page";

export interface Options {
  port: number;
  dataPath: string;
  /** Where to listen. Only a container needs more than this computer. */
  hostname?: string;
  /** The address people open, such as "https://server.example/ear", if not this computer's. */
  publicUrl?: URL | null;
}

const CHECK_ID = /^\d{8}-\d{6}$/;
const CLIP_NAME = /^s[1-6]-f\d{2}-try\d{1,3}$/;
const MAX_BODY_BYTES = 2_000_000;

export async function createServer(options: Options) {
  const { port, dataPath, hostname = "127.0.0.1", publicUrl = null } = options;
  const worklet = await buildWorklet();
  // Bun's own bundling (which reloads as you edit) only works at the root of an address.
  const page = publicUrl === null ? null : await buildPage(publicUrl.pathname);
  await endLastLine(dataPath);
  const allowed: Allowed = (request) => isExpected(request, publicUrl);
  return Bun.serve({
    hostname,
    port,
    maxRequestBodySize: MAX_BODY_BYTES,
    routes: {
      "/": page === null ? index : () => page.get("/")?.clone() ?? notFound(),
      "/healthz": () => new Response("ok"),
      "/capture-worklet.js": () =>
        new Response(worklet, { headers: { "content-type": "text/javascript" } }),
      "/api/attempts": {
        GET: async (request) =>
          allowed(request)
            ? Response.json(await readAttempts(dataPath))
            : new Response("Forbidden", { status: 403 }),
        POST: (request) => saveAttempt(request, dataPath, allowed),
      },
      "/api/checks/:id": {
        PUT: (request) =>
          save(request, allowed, "application/json", CHECK_ID.test(request.params.id), () =>
            join(dataPath, "checks", request.params.id, "check.json"),
          ),
      },
      "/api/checks/:id/clips/:name": {
        PUT: (request) => {
          const { id, name } = request.params;
          const valid = CHECK_ID.test(id) && CLIP_NAME.test(name);
          return save(request, allowed, "audio/wav", valid, () =>
            join(dataPath, "checks", id, `${name}.wav`),
          );
        },
      },
    },
    fetch: (request) => page?.get(new URL(request.url).pathname)?.clone() ?? notFound(),
  });
}

async function saveAttempt(
  request: Request,
  dataPath: string,
  allowed: Allowed,
): Promise<Response> {
  if (!isFromApp(request, allowed)) {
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
  allowed: Allowed,
  type: string,
  validName: boolean,
  path: () => string,
): Promise<Response> {
  if (!isFromApp(request, allowed)) {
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

type Allowed = (request: Request) => boolean;

/** Other websites open in the browser must not be able to write files here. */
function isFromApp(request: Request, allowed: Allowed): boolean {
  const origin = request.headers.get("origin");
  // Only the host is compared, as a proxy may take https and pass on plain http.
  return allowed(request) && origin !== null && hostOf(origin) === new URL(request.url).host;
}

function hostOf(origin: string): string | null {
  return URL.canParse(origin) ? new URL(origin).host : null;
}

/** A website can point its own name at this computer, so the name asked for is checked too. */
function isExpected(request: Request, publicUrl: URL | null): boolean {
  const { hostname } = new URL(request.url);
  return ["localhost", "127.0.0.1", publicUrl?.hostname].includes(hostname);
}

function notFound(): Response {
  return new Response("Not found", { status: 404 });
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
