import type { Repo, Violation } from "./repo";

export const COVERS: Record<string, string> = {
  "test/lint/repo-rules.test.ts": "lint/main.ts",
  "test/lib/lessons.test.ts": "web/lib/lesson.ts",
  "test/scripts/description.test.ts": "scripts/proof/description.ts",
  "test/web/type-scale.test.ts": "web/styles.css",
};

export function testLayoutViolations(repo: Repo): Violation[] {
  return repo.files
    .filter((file) => /^test\/.*\.test\.tsx?$/.test(file) && !isMirrored(repo, file))
    .map((file) => ({
      file,
      line: 1,
      message:
        "No source file matches this test. Name it after the file it covers (src/a/b.ts → test/a/b.test.ts), or add it to COVERS in lint/test-layout.ts.",
    }));
}

function isMirrored(repo: Repo, test: string): boolean {
  const covers = COVERS[test];
  if (covers) {
    return repo.has(covers);
  }
  const name = test.replace(/^test\//, "").replace(/\.test\.tsx?$/, "");
  return [`src/${name}.ts`, `web/${name}.ts`, `web/${name}.tsx`, `${name}.ts`].some((path) =>
    repo.has(path),
  );
}
