# Code style

The rules live in code, and each one's message says what to do instead. `bun run check` runs them
all; `bun run format` fixes what it can. This page says where a rule lives and holds the few that
need judgement.

| Where | Holds |
| --- | --- |
| [`biome.json`](../biome.json) | Formatting, function size and complexity, naming, who may import what, `fetch` only in `web/api.ts`, no `<select>` |
| [`lint/`](../lint/main.ts) | Comments, pure modules, browser-safe imports, palettes, test names, links in docs |
| `test/web/type-scale.test.ts` | Every font size is a token |
| `test/no-network.ts` | `fetch` reaches only this computer in tests |
| `scripts/proof/description.ts` | A PR's description has Change, Why, How and Proof |

## Adding a rule

When a review finds something twice, encode it rather than writing it down. Take the first that
works: a type or API that makes the mistake impossible, a Biome rule, a rule in `lint/` (with a
case in `test/lint/`), a test. Write it here only when none can check it.

An exception goes in the rule's own list with its reason, never as a suppression in the file.

## Comments

Banned, except one line that gives a reason from outside this repo: a browser bug, another
service's behaviour, old data. `// why: Web Audio delivers blocks of 128 samples`. A file gets
three, or one per 200 lines.

## Needs judgement

- **Name the intent.** Prefer `isEmptySection` over a bare `insertAt === idx + 1`, and
  `byDueThenTitle` over an inline sort callback.
- **Keep helpers close** to the code that uses them. Share one when it expresses a common rule,
  not to satisfy a size limit.
- **Web logic in `web/lib/`**, as pure functions. Components render.
- **Test at the public boundary.** Name a test for what you can observe, and cover failures and
  persistence where they apply.
