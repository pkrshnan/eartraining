// Bundles the page to be served from under a path, such as /ear on a server with other apps.

import { basename, join } from "node:path";

/** Each file's response, by its path below `base`. The page itself is "/". */
export async function buildPage(base: string): Promise<Map<string, Response>> {
  const built = await Bun.build({
    entrypoints: [join(import.meta.dir, "../web/index.html")],
    publicPath: `${base.replace(/\/$/, "")}/`,
    minify: true,
  });
  const files = built.outputs.map((file) => {
    const isPage = file.path.endsWith(".html");
    const headers = {
      "content-type": file.type,
      // Other files have their content's hash in their name, so they never change.
      "cache-control": isPage ? "no-cache" : "public, max-age=31536000, immutable",
    };
    return [isPage ? "/" : `/${basename(file.path)}`, new Response(file, { headers })] as const;
  });
  return new Map(files);
}
