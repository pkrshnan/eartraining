import { basename, join } from "node:path";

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
      "cache-control": isPage ? "no-cache" : "public, max-age=31536000, immutable",
    };
    return [isPage ? "/" : `/${basename(file.path)}`, new Response(file, { headers })] as const;
  });
  return new Map(files);
}
