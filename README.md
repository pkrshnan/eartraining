# eartraining

A practice app for learning guitar towards songs you want to play. It listens to a guitar plugged
into an audio interface. Runs on your own computer or home server; nothing is sent anywhere else.

Built so far:

- **Today**: connects the guitar, then shows the note you play and everywhere else it is on the neck
- **Fretboard**: names a note to find on a string, times you, and brings notes back for review
- **Ear**: four steps, each with levels: find one note by ear, find the key of a loop, know a note by how it feels in the key, then play back phrases
- **Tuner**: follows the string you play and marks each one done
- **Guitar check**: plays through every fret to see whether the app hears each one correctly

```sh
bun install
bun run start   # http://localhost:8790
bun run dev     # the same, reloading as you edit, with separate practice data in data/dev
bun run check   # lint, types and tests
```

You hear the guitar through the Scarlett's own Direct monitor, which has no delay; the app doesn't
play it back.

If Direct is on but silent on Linux, the Solo's routing may need setting up. The headphones must play
the mixer, and the guitar must feed it:

```sh
amixer -c Gen cset name="Mixer Input 01 Capture Enum" "Analogue 1"    # front jack
amixer -c Gen cset name="Analogue Output 01 Playback Enum" "Mix A"    # left
amixer -c Gen cset name="Analogue Output 02 Playback Enum" "Mix B"    # right
amixer -c Gen cset name="Monitor Mix B Input 01 Playback Volume" 150  # right as loud as left
amixer -c Gen cset name="Direct Monitor Playback Switch" off          # off and on again
amixer -c Gen cset name="Direct Monitor Playback Switch" on           # to use the new levels
```

Linux puts its saved settings back whenever the Scarlett reconnects, so save these once they sound
right:

```sh
sudo alsactl store Gen
```

## On a home server

The `Dockerfile` runs it as a service that keeps everything in `/data`. Browsers only allow guitar
input over HTTPS (or on localhost), so put it behind a proxy such as Tailscale Serve. It has no
sign-in of its own, so keep it on a private network. Set `PUBLIC_URL` to the address people open,
such as `https://server.example/ear`. The proxy must remove the path (`/ear`) and keep the host name;
Tailscale Serve does both.

At a path beside [dashboardify](https://github.com/pkrshnan/dashboardify), finishing a run ticks the
habit whose id is `guitar`.

## Your data

Your progress is in `data/attempts.jsonl`, one line per answer. Guitar check results and recordings go to
`data/checks/`. Git ignores all of `data/`, so back it up yourself.

- [docs/PLAN.md](docs/PLAN.md): what gets built, in what order, and why
- [docs/design/](docs/design/): the screens, also on the
  [design canvas](https://claude.ai/artifact/WgXCTtx3UWinrzP9bJpKvL)
- [docs/research/](docs/research/): resources and methods
