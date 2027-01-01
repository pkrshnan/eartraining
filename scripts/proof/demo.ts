import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface Demo {
  url: string;
  stop: () => Promise<void>;
}

const START_TIMEOUT_MS = 30_000;

export async function startDemo(cwd: string): Promise<Demo> {
  const port = await freePort();
  const data = await mkdtemp(join(tmpdir(), "proof-data-"));
  const child = Bun.spawn(["bun", "src/main.ts"], {
    cwd,
    env: { ...process.env, PORT: String(port), DATA_PATH: data, HOST: "", PUBLIC_URL: "" },
    stdout: "ignore",
    stderr: "inherit",
  });
  const url = `http://localhost:${port}`;
  const stop = async () => {
    child.kill();
    await child.exited;
    await rm(data, { recursive: true, force: true });
  };
  try {
    await ready(url);
  } catch (error) {
    await stop();
    throw error;
  }
  return { url, stop };
}

async function ready(url: string): Promise<void> {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const response = await fetch(`${url}/healthz`).catch(() => null);
    if (response?.ok) {
      return;
    }
    await Bun.sleep(100);
  }
  throw new Error("The app didn't start");
}

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const probe = createServer().listen(0, () => {
      const address = probe.address();
      probe.close(() => resolve(typeof address === "object" && address ? address.port : 0));
    });
  });
}
