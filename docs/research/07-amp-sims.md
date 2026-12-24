# Amp and effects simulation with Neural Amp Modeler (NAM)

Researched 2026-12-24. No audio was played, nothing installed, no setting changed.

**Marks:** **[P]** read on the linked page (or the file itself). **[S]** seen only in a search summary. **[PC]** read-only check on this machine. **[E]** my estimate or judgement.

## Recommendation

**Run the amp in a native host on the PC, beside the app. The app keeps the tone recipes and, later, switches presets. But spend one evening measuring first, because the browser would be simpler if it is fast enough.**

- Native has a published figure for this interface: **8.1 ms** round trip at 128 frames on a Solo 4th Gen with PipeWire [P] ([source](https://interfacinglinux.com/2026/02/13/silent-pro-audio-pipewire-reaper-and-windows-vsts-on-linux/)).
- The browser engine is ready and easy to add, but I found no trustworthy browser-on-Linux figure. My guess is 20 to 80 ms [E].
- **Decision rule [E]:** if Helium measures 20 ms or less with no crackles, build it in the browser instead. If native cannot stay under 12 ms without dropouts, or the tone does not make practice better, drop the feature.
- **Smallest first step:** no app code. Load one amp capture in a host, play 言って。 along with its video, and see whether you want this.
- **When:** run the experiment any time. Build after "Loop it". Give the Loop it song format an optional `tone` field per section now.

## 1. Where the amp should run

| | (a) Browser: NAM in an AudioWorklet | (b) Native host on the PC |
|---|---|---|
| Round trip on Linux | Unmeasured; 20 to 80 ms [E] | About 6 to 9 ms for Scarletts at 64 to 128 frames [P]/[S] |
| Install | None | Host, plugins, maybe a helper service |
| Preset switching | A function call | Needs a bridge (below) |
| Works from the Mac | Yes, same page | No. The Mac needs its own host or plugin |
| Container | Just static files | Host must live outside it |
| Effects | Write or wire up in Web Audio | Ready-made plugins |

**Latency evidence**
- Native: the Solo figure above used a cable from output to input and `jack_iodelay`. The same page says USB port choice can shift latency by a few ms [S]. A [leaderboard note](https://www.linuxdj.com/notes/round-trip-latency-leaderboard-2026-linux-usb-audio-interfaces/) explains why buffer size alone is not the round trip [P].
- Browser, macOS 2021 only: defaults about 67 ms Chrome and 55 ms Firefox; tuned about 19 and 14 ms ([Jeff Kaufman](https://www.jefftk.com/p/browser-audio-latency)) [P].
- Browser, Linux: an old [Chromium bug](https://issues.chromium.org/issues/41002993) says its buffer there is at least 512 frames (10.7 ms each way) [S]. One Firefox user on PipeWire [reported 74 ms](https://connect.mozilla.org/t5/discussions/prioritize-or-default-to-native-pipewire-audio-backend-in/td-p/111643) [S].
- The app's "Measure delay" records the Scarlett's digital loopback when it finds one (`web/audio/measure-delay.ts`). That skips the converters, so it reads low. No result is saved in `data/checks/`.

**What delay is tolerable**
- [Lester and Boley 2007](https://aes2.org/publications/elibrary-page/?id=14256): acceptable delay ranged from 42 ms down to under 1.4 ms, depending on instrument and monitoring [S]. I did not get the guitar figures.
- A [vendor blog](https://virscient.com/2026/02/15/why-latency-matters/) quoting an AES test gives about 12 ms for guitarists [S].
- My working bands [E]: under 12 ms good; 12 to 20 usable; over 30 spoils fast picking. 16ths at 180 BPM are 83 ms apart.

**Native hosts**

| Option | What it is | Fit |
|---|---|---|
| [neural-amp-modeler-lv2](https://github.com/mikeoliphant/neural-amp-modeler-lv2) | NAM LV2 plugin, A1 and A2, GPL-3.0; does not resample, so run at 48 kHz [P] | **The player to use.** [AUR git package](https://aur.archlinux.org/pkgbase/neural-amp-modeler-lv2-git) [S]; not in the repos [PC] |
| Carla | Plugin host with a GUI; can set the model file [P] (LV2 page) | Best for the experiment. In the repos [PC] |
| [mod-host](https://github.com/mod-audio/mod-host) | Headless LV2 host with a text socket (`add`, `connect`, `patch_set`, `preset_load`, `bypass`), GPL-3.0 [P] | Best for app control. Not in the repos [PC]; with PipeWire's JACK untested |
| [Ratatouille](https://github.com/brummer10/Ratatouille.lv2) | Loads two NAM models and an IR, resamples, BSD-3 [P] | Good all-in-one; A2 support not stated |
| Guitarix | Own amp, effects, and NAM loading [S] | In the repos [PC]; A2 unconfirmed |
| AIDA-X | In the repos [PC] | Loads its own model format, not `.nam` [S] |
| PipeWire [filter-chain](https://docs.pipewire.org/page_module_filter_chain.html) | No extra host | Setting a model file through it is [unconfirmed](https://gitlab.freedesktop.org/pipewire/pipewire/-/issues/2795) [S] |

This PC [PC]: Ryzen 7 5800X3D, PipeWire 1.6.12 with `pipewire-jack`, user in the `realtime` group (priority limit 98). Current quantum is 1024 (21 ms), minimum 32; governor `powersave`. Ask for 128 per program (`PIPEWIRE_LATENCY=128/48000`) instead of forcing it system-wide [E].

**How the page would switch presets** (none tested)

| Route | For | Against |
|---|---|---|
| App server → Unix socket mounted into the container → small host service → mod-host | No browser prompts; both browsers | A systemd user service to write; only when served from this PC |
| Page → WebSocket on `127.0.0.1` | No container wiring | Chrome and recent Firefox [ask permission](https://developer.chrome.com/blog/local-network-access) for loopback [S] |
| Page → Web MIDI → virtual MIDI port → host | No server part | Permission prompt; mapping program changes to models needs setup |

Use the first [E]. Before any of them, switch by hand in Carla.

## 2. NAM in the browser

| Project | Licence | Runs | Isolation / SharedArrayBuffer | State |
|---|---|---|---|---|
| [neural-amp-modeler-wasm](https://github.com/tone-3000/neural-amp-modeler-wasm) (TONE3000) | MIT | A2 on a SIMD engine; also links NAM Core, so A1 should load [E]; IR node, live input | **Not needed** [P] | **Best.** 4.1.0, 2026-12-10 [P] |
| [NAM web player](https://www.tone3000.com/blog/introducing-the-nam-web-player) (TONE3000, 2025) | open source | player, not an engine | **Needs COOP and COEP** [P] | Avoid: clashes with YouTube and a shared origin |
| [rig-engine](https://github.com/3x-haust/rig-engine) | MIT | A1, A2, LSTM, AIDA-X | Not needed [P] | Very new (3 commits) |
| [profondo](https://github.com/MassimoDanieli/profondo) | MIT | A1, A2, LSTM; bass rig app | Not mentioned [P] | A finished app to try |

- **CPU:** on an Apple M4 Pro, rig-engine needed 0.19 s (A1 standard), 0.15 s (A2 full) and 0.02 s (A2 small) per second of audio [P]. It says TONE3000's engine was on par. On this PC, expect one A2 model to take 20 to 40% of one core [E].
- The engine needs HTTPS or localhost [P], which `/ear` has. Captures are trained at 48 kHz, so open the `AudioContext` at 48000 [E].
- In the app it would be: guitar → gate → NAM → cab IR → effects → output, with the pitch detector still on the dry input [E].

## 3. Monitoring

- With a software amp, **Direct monitor must be off**, or the dry guitar plays on top, ahead of the amp.
- Now [PC]: Direct is **off**, outputs 1 and 2 play `PCM 1`/`PCM 2` directly, and `Mixer Input 01` is off. So only computer audio is heard, which is what a software amp needs. This differs from the README's routing.
- Trap [E]: with the README routing (outputs on Mix A/B, guitar in `Mixer Input 01`), turning Direct off may still pass dry guitar. The [driver](https://github.com/torvalds/linux/blob/master/sound/usb/mixer_scarlett2.c) keeps a separate direct-monitor mix from the normal mix [P], and the normal Mix A level for input 1 is up [PC]. Safe setting: `amixer -c Gen cset name="Analogue Output 01 Playback Enum" "PCM 1"`, and `02` to `"PCM 2"`. Check by ear with the amp bypassed.
- A later app switch "Amp on/off" would run these commands through the same host service.
- **Both at once:** PipeWire lets several programs record one source, so the browser can detect pitch on the dry input while the host processes it. Standard behaviour [E]; not tried here. Never feed the host from a loopback source.

## 4. Tones

| Source | What | Limits |
|---|---|---|
| [TONE3000](https://www.tone3000.com) | NAM captures and cab IRs | Below |
| [Engine sample library](https://github.com/tone-3000/neural-amp-modeler-wasm/tree/main/library/models) | A2: JCM800, Deluxe Reverb, AC10, JC-120 and others [P] | Repo is MIT [P]; whether that covers the captures is not spelled out |
| Your own captures | NAM training | Needs the real amp |

- **API:** OAuth with PKCE, a publishable key, 100 requests a minute. Free for non-commercial projects, limited to TONE3000's own pick-a-tone flow and your library lists ([guide](https://github.com/tone-3000/api)) [P].
- **[API terms](https://www.tone3000.com/api/terms)** (dated 2026-11-17) [P]: no bulk download or caching of the catalogue; download only what the user asks for; no redistributing or re-hosting; keep creator names and licences. Each tone has its own licence (T3K, CC BY, CC BY-NC).
- **[Site terms](https://www.tone3000.com/terms)** [P]: no bots, no bundling or redistributing tones. T3K tone pages allow use and publishing your recordings, not sharing the file [S].
- **For this public repo:** never commit a model or IR. Keep them in `data/` (git ignores it) and store only a link, name, author and licence in recipes. The repo having no licence does not change the tones' terms. Start by downloading by hand; skip the API.
- **Formats:** `.nam` is JSON; sample A2 files are about 295 KB and an A1 about 420 KB [P]. Cab IRs are WAV, usually 48 kHz mono, tens of KB [E]. A "full rig" capture includes the cab, so no IR.
- **Newer architecture:** [A2](https://www.tone3000.com/guides/nam-a2-the-complete-guide), released 2026-06-02 [S], is about 30 to 40% cheaper than A1 standard, with a "lite" size in the same file [P]. Older players cannot load A2 [S]. Ask the API for it by name; the default leaves it out [P].

**NAM covers amps and drive pedals only.** It does not do time effects. Add:

| Effect | Browser | Native |
|---|---|---|
| Noise gate (before the amp) | small worklet | [LSP](https://lsp-plug.in) gate |
| EQ | `BiquadFilterNode` | LSP EQ |
| Compressor | `DynamicsCompressorNode` (check added delay) | LSP compressor |
| Delay | `DelayNode` with feedback | LSP delay |
| Reverb | `ConvolverNode` with an IR | Dragonfly |
| Chorus | `DelayNode` swept by an oscillator | LSP chorus |

LSP and Dragonfly are in the repos [PC].

## 5. Matching songs

**What is known.** Little about the recordings themselves. Nothing below was checked by ear.

| Song | Found | Start with [E] |
|---|---|---|
| 言って。 | Nothing about the studio gear, or who plays which part. **Live, 2021** ([Sound & Recording](https://www.snrec.jp/entry/report/concert_yorushika)) [P]: n-buna on Strat and Tele straight from a Fractal Axe-Fx III (pedals listed include a Walrus Slo reverb and Orange Kongpressor); 下鶴光康 on Strat, Jaguar, Les Paul and acoustic into Orange and Fender amps. A [fan gear list](https://guitarkizaihikaku.com/yorushika-n-buna/) cites no interviews [P] | Light crunch, mid-forward, compressor, short reverb, quiet delay on lead (333 ms quarter or 250 ms dotted eighth at 180 BPM) |
| good 4 u | Producer's credits and a chorus effect on the entering guitar ([Wikipedia](https://en.wikipedia.org/wiki/Good_4_U)) [P]; Nigro says it was made "in the box" ([Rolling Stone](https://www.rollingstone.com/music/music-features/daniel-dan-nigro-chappell-roan-olivia-rodrigo-interview-podcast-1235184299/)) [S]. No amp named | Verse: clean with chorus. Chorus: tight distortion |
| Everlong | A [Guitar.com feature](https://guitar.com/features/artist-rigs/the-guitar-gear-used-on-the-foo-fighters-the-colour-and-the-shape/) says Grohl used a Fender ToneMaster for most of the album [S] (page blocked). Nothing specific to this song | Big mid-gain Fender or Mesa-style, drop D, little reverb |
| Sugar, We're Goin Down | No source for the studio rig. Fan guides disagree. Later [rig rundowns](https://www.premierguitar.com/rig-rundown-fall-out-boy) show Orange amps [S] | Marshall-style high gain |

How to Train Your Dragon pieces are orchestral, played from guitar arrangements, so there is no record tone to match: clean and reverb [E]. Still to try by hand: the official band score for 夏草が邪魔をする has a playing guide and a long interview with n-buna ([publisher](https://www.shinko-music.co.jp/item/pid0358899/)) [S]. The [Natalie interview](https://natalie.mu/music/pp/yorushika) refused automated reading.

**Recipe format** (one per part and section, in the song file):

```yaml
tone:
  lead-solo:
    amp: { name: "JCM800 crunch", link: "https://...", author: "...", licence: "T3K", gain_db: 0 }
    cab: null            # null when the capture includes it
    gate_db: -60
    comp: light
    delay: { note: "1/4", feedback: 0.25, mix: 0.15 }
    reverb: { type: room, mix: 0.12 }
    chorus: null
    confidence: guess    # guess | by-ear | sourced
    source: ""
```

**Automatic tone matching from a record: not realistic here.** NAM training needs the dry signal and the same signal through the gear, which a released song does not give [E]. Research estimates effects from audio, but narrowly: one [preprint](https://arxiv.org/abs/2612.34637) covers only reverb, delay and distortion with a 10-person listening test [P]; [another](https://arxiv.org/abs/2604.22276) predicts and searches effect settings, and its summary says nothing about mixed songs [P]. Picking a capture by ear and saving the recipe is the practical way.

## 6. Plan

**The experiment (one evening, needs your permission to install)**
1. Install `jack_delay`, Carla and the NAM LV2 plugin.
2. Cable a headphone or line output to Input 1. Turn outputs down first and Direct off.
3. `PIPEWIRE_LATENCY=128/48000 pw-jack jack_delay`, wire it in `qpwgraph`, note ms. Repeat at 64 and 256. Watch the ERR column in `pw-top` for dropouts.
4. Browser, in Helium and Firefox: the same cable, measured from Input 1. "Measure delay" prefers the loopback today, so this needs a throwaway change or page that records the input instead.
5. Unplug the cable, load a JCM800 or Deluxe capture, play fast 16ths and then along with the video for ten minutes. Compare with Direct monitor.

**Pass:** 12 ms or less native, no crackles, and you would rather practise with it.

**Rough size** [E]

| Work | Time |
|---|---|
| Experiment | 1 evening |
| Native: saved chains, recipes shown in the app | 1 day |
| Native: switching from the app (host service, socket, routing) | 4 to 7 days |
| Browser instead: engine, effects, presets, monitoring switch | 3 to 5 days |
| A recipe for one song, by ear | 1 to 2 hours |

**Risks**
- **Tone chasing eats practice time.** The biggest risk to the goal [E]. Cap it: two or three presets per song.
- Latency or dropouts, worst in the browser; other programs running may make them worse.
- Amp distortion hides sloppy muting and uneven picking. Check hard parts clean too.
- Dry detection stays accurate, but gain makes unwanted string noise audible that the app does not mark.
- The native route is Linux-only and adds things to keep running. TONE3000 terms can change.
- Loud surprises when routing changes or a cable loops output to input.

**Against "Loop it":** Loop it comes first; it serves the main goal directly, and this only makes it nicer. Exception: the experiment costs one evening and no code. A software amp also delays your playing against the video by the round trip, which is one more reason to keep it small.

## Not confirmed
- Any latency on this PC, native or browser.
- Browser-on-Linux latency anywhere with a sound method.
- Guitar-specific tolerance from a primary source.
- A2 in Ratatouille and Guitarix; mod-host on PipeWire; A1 loading in the TONE3000 engine.
- Studio tones for all four songs.
- Whether a TONE3000 model downloaded by hand may be copied into the app's own storage. Personal use looks fine, but the terms do not say [E].
