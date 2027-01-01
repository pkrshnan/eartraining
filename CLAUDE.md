# eartraining

A practice app for learning guitar towards songs. It listens to a guitar plugged into an audio
interface. Bun and TypeScript: a small server and a Preact web app. The user reviews every PR.

## Commands

```sh
bun run check      # lint, repo rules, typecheck, tests (what CI runs)
bun run format     # Biome fixes and import order
bun run dev        # localhost:8790, with separate practice data in data/dev
bun run proof …    # pictures of the app for a PR, before and after
```

## Docs

Read the one for the area you change.

| Doc | Holds |
| --- | --- |
| [PLAN.md](docs/PLAN.md) | What gets built, in what order, and why |
| [listening.md](docs/listening.md) | How the app hears the guitar, and why its thresholds are what they are |
| [style.md](docs/style.md) | Where each rule is enforced, comments, adding a rule |
| [pull-requests.md](docs/pull-requests.md) | What a PR description needs, and taking its pictures |
| [01-ear-training.md](docs/research/01-ear-training.md) | Research: ear training |
| [02-fretboard-chords-theory.md](docs/research/02-fretboard-chords-theory.md) | Research: fretboard, chords and theory |
| [03-technique-practice.md](docs/research/03-technique-practice.md) | Research: technique and practice |
| [04-goal-songs.md](docs/research/04-goal-songs.md) | Research: goal songs |
| [05-tech-and-existing-products.md](docs/research/05-tech-and-existing-products.md) | Research: tech and existing products |
| [06-lead-guitar.md](docs/research/06-lead-guitar.md) | Research: lead guitar |
| [07-amp-sims.md](docs/research/07-amp-sims.md) | Research: amp sims |

## Rules no check can catch

Everything else is enforced by `bun run check`, and the message says how to fix it. When you are
corrected, add a check ([style.md](docs/style.md#adding-a-rule)), not a line here or a comment.

- Small stacked PRs: each branch on the previous one, each passing `bun run check` with tests and
  doc updates.
- Every PR description has **Change:**, **Why:** and **How:** paragraphs, then Proof: pictures for
  `web/` changes, real output otherwise. Read [pull-requests.md](docs/pull-requests.md) before
  opening one; CI checks it.
- The repo is public: proof shows an empty or made-up history, never real practice data or
  recordings.
- Writing: short plain sentences, day-month dates ("3 Nov"), 24-hour times.
