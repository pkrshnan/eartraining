import { join } from "node:path";
import { createServer } from "./server";

const server = await createServer({
  port: Number(process.env.PORT ?? 8790),
  dataPath: process.env.DATA_PATH ?? join(import.meta.dir, "../data"),
  hostname: process.env.HOST || undefined,
  publicUrl: process.env.PUBLIC_URL ? new URL(process.env.PUBLIC_URL) : null,
});

console.log(`Open ${process.env.PUBLIC_URL || `http://localhost:${server.port}`}`);
