import { dirname, join } from "node:path";
import ts from "typescript";
import { isCode, lineOf, matchesAny, type Repo, type Violation, walk } from "./repo";

export const PURE = [
  "src/attempt.ts",
  "web/audio/{delay,fine-pitch,level,note-tracker,pluck,ringing,soft-pick}.ts",
  "web/lib/{base,check,ear-steps,echo,echo-words,find,find-words,key-lesson,keys,lesson}.ts",
  "web/lib/{match-lesson,notes,review,scene-art,sound-lesson,sounds,tuner,words}.ts",
];

const IMPURE_MODULES = /^(bun(:.*)?|node:(?!crypto$).*)$/;
const IMPURE_GLOBALS = new Set(["Bun", "document", "fetch", "localStorage", "process"]);
const IMPURE_CALLS = new Set(["Date.now", "Math.random"]);

export function purityViolations(repo: Repo): Violation[] {
  return repo.files
    .filter((file) => isCode(file) && isPure(file))
    .flatMap((file) => impurities(file, repo.tree(file)));
}

function isPure(file: string): boolean {
  return matchesAny(file, PURE);
}

export function impurities(file: string, tree: ts.SourceFile): Violation[] {
  const found: Violation[] = [];
  const report = (node: ts.Node, what: string) =>
    found.push({
      file,
      line: lineOf(tree, node.getStart(tree)),
      message: `${what} in a pure module (lint/imports.ts). Take the value as an argument, or move this to the store or service that calls it.`,
    });
  for (const { module, node } of valueImports(tree)) {
    if (IMPURE_MODULES.test(module)) {
      report(node, `"${module}"`);
    }
  }
  walk(tree, (node) => {
    const name = impureExpression(node);
    if (name) {
      report(node, `\`${name}\``);
    }
  });
  return found;
}

function impureExpression(node: ts.Node): string | undefined {
  if (ts.isNewExpression(node) && node.getText() === "new Date()") {
    return "new Date()";
  }
  if (ts.isPropertyAccessExpression(node)) {
    const name = node.getText();
    return IMPURE_CALLS.has(name) || name === "Temporal.Now" ? name : undefined;
  }
  return ts.isIdentifier(node) && IMPURE_GLOBALS.has(node.text) && isReference(node)
    ? node.text
    : undefined;
}

function isReference(node: ts.Identifier): boolean {
  const { parent } = node;
  const isMember = ts.isPropertyAccessExpression(parent) && parent.name === node;
  const isName =
    ("name" in parent && parent.name === node) ||
    (ts.isBindingElement(parent) && parent.propertyName === node);
  return !(isMember || isName || ts.isPropertyAssignment(parent));
}

export function browserViolations(repo: Repo): Violation[] {
  const seen = new Set<string>();
  const found: Violation[] = [];
  const visit = (file: string, via: string) => {
    if (seen.has(file)) {
      return;
    }
    seen.add(file);
    const tree = repo.tree(file);
    for (const { module, node } of valueImports(tree)) {
      const target = resolveImport(repo, file, module);
      if (target) {
        visit(target, via);
      } else if (/^(bun|node)\b/.test(module)) {
        found.push({
          file,
          line: lineOf(tree, node.getStart(tree)),
          message: `"${module}" ends up in the browser bundle through ${via}. Move the shared part to a file without it.`,
        });
      }
    }
  };
  for (const file of repo.files.filter((f) => f.startsWith("web/") && isCode(f))) {
    visit(file, file);
  }
  return found;
}

function resolveImport(repo: Repo, from: string, module: string): string | undefined {
  if (!module.startsWith(".")) {
    return undefined;
  }
  const base = join(dirname(from), module);
  return [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((path) => repo.has(path));
}

function valueImports(tree: ts.SourceFile): { module: string; node: ts.Node }[] {
  return tree.statements.flatMap((node) => {
    const isValue =
      (ts.isImportDeclaration(node) && !isTypeOnly(node)) ||
      (ts.isExportDeclaration(node) && !node.isTypeOnly);
    const from = isValue ? node.moduleSpecifier : undefined;
    return from && ts.isStringLiteral(from) ? [{ module: from.text, node }] : [];
  });
}

function isTypeOnly({ importClause }: ts.ImportDeclaration): boolean {
  if (!importClause || importClause.name) {
    return false;
  }
  const names = importClause.namedBindings;
  return (
    importClause.phaseModifier === ts.SyntaxKind.TypeKeyword ||
    (names !== undefined &&
      ts.isNamedImports(names) &&
      names.elements.length > 0 &&
      names.elements.every((name) => name.isTypeOnly))
  );
}
