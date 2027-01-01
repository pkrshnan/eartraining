# Pull requests

Every PR says what it does and shows that it works, so it can be reviewed without running it.
The [template](../.github/pull_request_template.md) has the layout; the `Description` check fails
without it (rules in `scripts/proof/description.ts`).

```md
## What changed

**Change:** What is different now, for the user or the API. Under 300 characters.

**Why:** The problem, or the plan step it builds.

**How:** The approach, and what to look at closely.

## Proof

Pictures or output, by kind of change (below).
```

Keep each to a short paragraph. "`bun run check` passes" isn't proof: CI already says so.

## Proof

| Change | Show |
| --- | --- |
| A page | Before and after, on desktop and phone |
| An interaction | A recording of it |
| `web/` with nothing to see | `No visible change: <why>`, and output in a code block |
| API or server | The command or request and its real output, in a code block |
| A bug | It failing before and working after: the picture, or the new test run on the old code |
| What the app hears | The test for the audio case, failing before and passing after |
| Docs only | What you checked: links, commands run |

**The repo is public.** Show only demo data: no real recordings, practice history, addresses
or tokens, in pictures or in output. Uploaded pictures are hard to take back.

## Taking pictures

```sh
bun run proof today ear --before origin/main   # before and after, desktop and phone
bun run proof ear --name choose-level --video \
  --do 'click=.levels button + button' --do 'wait=500'    # a GIF of the steps
bun run proof publish                             # uploads, prints Markdown for ## Proof
bun scripts/check-description.ts --file pr.md     # check the text before opening the PR
```

- It runs the app itself, on empty data and a fake microphone. `bun run proof` alone lists the
  options.
- `--before` shoots the commit where your branch left that ref. For a stacked PR, give the branch
  below, here and as the last argument of `check-description.ts`.
- Needs Firefox, or `PROOF_BROWSER` set to a Firefox or Chrome path; `--video` also needs `ffmpeg`.
- Look at the pictures before publishing. They are in `.proof/<branch>/`, and `publish` uploads
  everything there, so delete the ones you don't want.
- They go on the `pr-screenshots` branch, which is never merged. Links name a commit, so taking
  them again needs the new Markdown in the PR. Don't delete or force-push that branch: old PRs
  would lose their pictures.
