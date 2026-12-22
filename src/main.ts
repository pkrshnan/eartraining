import { join } from "node:path";
import { createServer } from "./server";

const server = await createServer({
  port: Number(process.env.PORT ?? 8790),
  dataPath: process.env.DATA_PATH ?? join(import.meta.dir, "../data"),
});

console.log(`Open http://localhost:${server.port}`);
