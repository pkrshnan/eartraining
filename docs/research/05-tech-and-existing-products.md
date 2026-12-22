# Tech feasibility and existing products

Researched 2026-12-22. **[S]** = a source or a check on this machine says so. **[J]** = my judgement or background knowledge, not checked.

## Summary

- Feasible. Single-note exercises are easy; checking an expected chord is realistic; open transcription of guitar chords or full songs is error-prone. [J]
- **Recommendation: a local web app (browser does live audio), plus a small Python helper only for offline song processing.** No Tauri on Linux.
- Hear yourself through the Scarlett's direct monitor, not through the browser.

## 1. Hardware path

**Seen on this machine (read-only)** [S]: kernel 7.3.6-3-cachyos, PipeWire 1.6.12, WirePlumber 0.5.19, Firefox 161. No Chromium or Google Chrome package.

- The Solo 4th Gen is detected: 24-bit, 44.1 to 192 kHz, currently 48 kHz. ALSA shows 4 capture and 2 playback channels.
- PipeWire already splits capture into mono sources: **"Scarlett Solo 4th Gen Input 1 Inst/Line"**, "Input 2 Mic", and monitor (loopback) sources, at least "Input 4".

**Guitar input** [S] ([user guide](https://fael-downloads-prod.focusrite.com/customer/prod/downloads/scarlett_solo_4th_gen_user_guide_v4-pdf-en.pdf)): **Input 1**, the front 1/4" jack, with **Inst** on (green). Input 2 is the rear XLR mic. The **Direct** button toggles hardware monitoring ("without any latency").

**Driver and tools** [S]
- Basic audio is class compliant. Mixer controls come from the `scarlett2` driver, kernel 6.8+ for this model ([INSTALL](https://github.com/geoffreybennett/alsa-scarlett-gui/blob/master/docs/INSTALL.md)). The separate FCP driver is only for the large 4th Gen units.
- Quirk: units ship in **MSD ("Easy Start") mode**, which limits features until disabled: hold 48V while powering on, use the GUI, or update firmware ([FAQ](https://github.com/geoffreybennett/alsa-scarlett-gui/blob/master/FAQ.md)). Whether this unit still has it on was not checked.
- [alsa-scarlett-gui](https://github.com/geoffreybennett/alsa-scarlett-gui): upstream 1.0beta9 (May 2026); the Arch/CachyOS repos carry 0.5.1; not installed. Optional for this project.
- [scarlett2-firmware](https://github.com/geoffreybennett/scarlett2-firmware) supplies updates. Recent kernel commits adjust controls for newer Gen 4 firmware (mostly 2i2).

**Browser capture**

```js
getUserMedia({ audio: {
  deviceId: { exact: scarlettInput1Id },
  echoCancellation: false, noiseSuppression: false, autoGainControl: false,
  channelCount: 1, sampleRate: 48000, latency: 0
}})
```

- All three processing flags must be off; they are voice-call processing that distorts or gates sustained notes. [J]
- Because of the split sources, pick "Input 1" as the device and no channel juggling should be needed. That both browsers list it under that name is **unverified**. If only a multichannel device appears, request 2 channels and split with `ChannelSplitterNode`.
- Don't trust `getSettings()`: check the signal with a level meter. Channel-count reporting has been unreliable ([example write-up](https://blog.addpipe.com/recording-true-stereo-audio-using-getusermedia/)). [S]
- Read `audioContext.sampleRate` rather than assume 48000; browsers differ in honouring rate and latency constraints ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/MediaTrackConstraints)). [J]
- **Firefox vs Chrome:** an open bug reports [distorted capture in Firefox on Arch Linux](https://bugzilla.mozilla.org/show_bug.cgi?id=2036218) with processing off, over WebRTC, while Chromium was fine. [S] It may not affect Web Audio analysis. Test Firefox first; keep Chromium as the fallback. [J]

## 2. Latency

No trustworthy Linux-plus-browser benchmark was found.
- [One measurement on **macOS**](https://www.jefftk.com/p/browser-audio-latency): default ~67 ms Chrome / ~55 ms Firefox; low-latency constraints ~19 / ~14 ms. [S]
- Linux/PipeWire: plan for **20 to 80 ms** round trip until measured with a loopback test. [J]
- Detection adds to this: a low note needs a 25 to 50 ms window. [J]

| Exercise | Tolerance [J] | Notes |
|---|---|---|
| Call and response | Very high | Latency irrelevant |
| Note finding on fretboard | High | 100 to 200 ms feedback feels fine |
| Chord check | High | Judge after the strum settles |
| Rhythm / timing score | Needs **calibration** | A constant offset can be subtracted; jitter cannot |
| Live monitoring through software | Poor above ~15 ms | Use direct monitor |

Direct monitor is the right answer for dry guitar. Its limit: no amp tone or effects. [J]

## 3. Pitch and chord detection

Low E2 = 82.4 Hz (period 12 ms; drop D is 73 Hz). Autocorrelation methods need at least two periods, so use 2048 or 4096 samples at 48 kHz. Main failure: octave errors, since a plucked low string can have harmonics stronger than the fundamental. [J]

**Monophonic**

| Option | Browser? | Licence | Last commit | Notes [J] unless stated |
|---|---|---|---|---|
| [pitchy](https://github.com/ianprime0509/pitchy) (McLeod) | Yes, pure JS [S] | 0BSD | 2026-10 | **First choice.** Has a clarity score for rejecting noise |
| [pitchfinder](https://github.com/peterkhayes/pitchfinder) (YIN and others) | Yes | GPL v3 (package.json) | 2025-12 | Fine; copyleft |
| [aubio](https://github.com/aubio/aubio) (YIN variants, onsets) | Python; WASM ports unchecked | GPL-3.0 | 2026-04 | Good for a Python backend |
| pYIN (in [librosa](https://github.com/librosa/librosa)) | No | ISC | 2026-12 | Smoother than YIN; suits offline use |
| [CREPE](https://github.com/marl/crepe) (neural) | Via TF.js ports, unchecked | MIT | 2024-08 | Most robust, much heavier |

Expected: with a clean DI signal, a sustained single note should be right nearly all the time, with errors at the pick attack and on decay. Delay ~30 to 80 ms. [J] CREPE beats pYIN by a wide margin on speech/music benchmarks ([paper](https://arxiv.org/pdf/2301.12258), as summarised by search); that is not a guitar measurement.

**Polyphonic**

| Option | Browser? | Licence / status | Notes |
|---|---|---|---|
| Chroma template matching | Yes, write it (~100 lines) | own code | Good for verifying expected chords; weak at inversions and extensions [J] |
| [Basic Pitch](https://github.com/spotify/basic-pitch) / [TS version](https://github.com/spotify/basic-pitch-ts) | Yes (TF.js) | Apache-2.0; Python 2025-11, TS **stale since 2023-01** | GuitarSet (acoustic, mono+poly): note F 0.79 ignoring offsets, 0.56 with ([paper](https://arxiv.org/abs/2203.09893)) [S]. 22.05 kHz, ~2 s training windows [S]: use after the phrase, not live [J]. Paper drops notes under ~120 ms [S] |
| [essentia.js](https://github.com/MTG/essentia.js) | Yes (WASM) | **AGPL-3.0**; last commit 2022 | Has chroma/key/chord building blocks; dated |
| [hf_midi_transcription](https://github.com/xavriley/hf_midi_transcription) | No (PyTorch) | README says MIT; 2026-01 | Guitar checkpoint, **solo monophonic** audio per README |
| [FretNet](https://github.com/cwitkowitz/guitar-transcription-continuous), [TabCNN](https://github.com/andywiggins/tab-cnn) | No | MIT (2023) / no licence detected (2019) | Research code predicting string+fret; don't build on it |
| [High-res guitar transcription](https://arxiv.org/abs/2402.15258), [TART](https://arxiv.org/abs/2510.02597) | No | papers | Stronger recent results; no usable release confirmed |

**String and fret ambiguity: audio alone often cannot tell which string/fret produced a pitch.** E4 can be open string 1 or fret 5, 9, 14 or 19 on strings 2 to 5. Timbre differs slightly, but do not rely on it. [J] Workarounds:
1. Constrain the question: "play C **on the A string**", and trust the player.
2. Drill one string or one position at a time.
3. Accept any valid location and show all of them.
4. Ask for two or three positions in sequence, or the same note on every string (checks count and octave, not strings).
5. Per-guitar calibration: record every string/fret and train a small classifier on inharmonicity and brightness. Experimental.
6. Camera or hex pickup. Out of scope.

**Verification is much easier than transcription.** Knowing the target is Am, the app asks "is there energy at A, C, E (and harmonics), and little at clashing pitches such as C#?" That is a yes/no score against one template instead of a search over all chords. Additions: match expected fundamentals with their harmonic series, score after the onset, and offer "strum slowly, one string at a time" to diagnose muted or wrong strings. It still struggles to confirm doubled notes or exact voicing. [J]

## 4. Libraries

| Need | Library | Licence | Status (last commit) |
|---|---|---|---|
| Playback, synth, transport | [Tone.js](https://github.com/Tonejs/Tone.js) | MIT | Active, 2026-12 |
| Tab/notation render and playback, Guitar Pro files | [alphaTab](https://github.com/CoderLine/alphaTab) | MPL-2.0 | Very active |
| Notation | [VexFlow](https://github.com/vexflow/vexflow) | MIT | Active (new org; old `0xfe` repo quiet) |
| Theory | [tonal](https://github.com/tonaljs/tonal) | MIT | Active |
| Chord diagrams | [svguitar](https://github.com/omnibrain/svguitar) | MIT | Active |
| Chord shape data | [chords-db](https://github.com/tombatossals/chords-db) | MIT | 2025-10 |
| Fretboard drawing | [fretboard.js](https://github.com/moonwave99/fretboard.js) | ISC | Stale (2022); own SVG is easy |
| Waveform and loop regions | [wavesurfer.js](https://github.com/katspaugh/wavesurfer.js) | BSD-3 | Active |
| Stem separation | [Demucs](https://github.com/adefossez/demucs) | MIT | Fixes only, no new features; [Meta repo](https://github.com/facebookresearch/demucs) archived |
| Time-stretch (browser, simplest) | [`preservesPitch`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/preservesPitch) | built in | Start here |
| Time-stretch / pitch shift (better) | [signalsmith-stretch](https://github.com/Signalsmith-Audio/signalsmith-stretch) (MIT, 2026-10); [Rubber Band](https://github.com/breakfastquay/rubberband) (GPL-2.0, 2026-12) | | Active |

GPL/AGPL matter little for private use, but would if published. [J] Demucs GPU/CPU speed on this machine was not tested.

## 5. Existing products and projects

| Product | Does well | Complaints / limits | Gap |
|---|---|---|---|
| [Rocksmith+](https://store.steampowered.com/app/2834910) | Real songs, real guitar, note highway | Alive; [small team, price cuts](https://www.ubisoft.com/en-us/game/rocksmith/plus/news-updates/6QLRU2tVz1xa2X2qFNS9b/rocksmith-dev-team-update-where-we-are-whats-next-and-where-we-stand) (July 2026). Steam reviews very negative; latency complaints | Subscription; follow-the-highway, not ear. No native Linux [J] |
| [Yousician](https://yousician.com/guitar) | Instant feedback, gamified path | Mis-hearing correct notes, billing/cancellation, plateau (low-quality aggregators) | Fixed path; little ear work [J] |
| [Fender Play](https://www.fender.com/play) | Structured video lessons, songs | Operating; added TV apps in 2026. Complaints not researched well | Does not appear to be built around listening to you [J] |
| [Simply Guitar](https://www.hellosimply.com/simply-guitar) | Very easy start | Paywall, billing, detection | Beginner ceiling; mobile only [J] |
| Chordify (site blocks automated link checks) | Chords for almost any song | Occasional wrong chords; features paywalled | Gives answers instead of training the ear [J] |
| [Moises](https://moises.ai/features) | Stems, tempo/pitch change, chords | Bugs, wrong tempo, refunds (small sample) | No curriculum, no check of your playing |
| [Soundslice](https://www.soundslice.com/plans) | Excellent synced notation + recording, looping, slow-down | Sparse reviews; some onboarding friction | You supply content; doesn't grade playing [J] |
| [ToneGym](https://www.tonegym.co) | Broad gamified ear training | Limited free tier; few independent reviews | Answered by clicking, not on guitar [J] |

**Open source worth reading before building** [S, descriptions from repos]
- [ivnvxd/guitar-trainer](https://github.com/ivnvxd/guitar-trainer) (MIT, 2026-12, [live](https://guitar.ivnv.io/)): browser-only; ear, neck, key and rhythm drills, some listening to the guitar, CAGED, song slow-down. **Closest prior art; try it first.**
- [PickHero](https://github.com/Artemarius/PickHero) (2026-02, no licence detected): Python, Guitar Pro tabs + aubio YIN scoring.
- [libreguitar](https://github.com/eozd/libreguitar) (GPL-3.0, stale 2021): fretboard drills from audio input.
- [note-by-note](https://github.com/Arkhanragel/note-by-note-rocksmith2014) (GPL-3.0, 2026-10): mod making Rocksmith 2014 wait for the right note.

**Main gap** [J]: nothing found joins *ear to fretboard to the user's chosen songs*: hear it, find it on the neck, verify by microphone, with per-song skill prerequisites and progress. Ear apps don't listen to the guitar, song apps spoon-feed, and drills are disconnected from goal songs. This rests on a limited survey.

## 6. Architecture

| | Browser only | **Browser + local Python (recommended)** | Desktop shell |
|---|---|---|---|
| Live audio | Web Audio + AudioWorklet | Same | Electron: same as Chromium. Tauri: WebKitGTK |
| Offline ML (Demucs, transcription) | Impractical | Yes | Still needs a sidecar |
| Effort | Lowest | Low to moderate | Higher |
| Main risk | Feature ceiling | Two languages | Tauri Linux mic/WebRTC gaps ([open issue](https://github.com/tauri-apps/wry/issues/85)) |

**Plan** [J]
1. Static TypeScript app served on `localhost` (a secure context, so the mic works). pitchy in an AudioWorklet, tonal, Tone.js, alphaTab, svguitar.
2. Add a small FastAPI service when song features arrive: Demucs stems, Basic Pitch draft transcriptions, chord/beat analysis, cached to disk. Treat its output as drafts to correct.
3. Keep live detection in the browser. Move capture to Python (`sounddevice` + aubio) only if measurement shows the browser is inadequate; keep the detector behind an interface.
4. Electron only if a standalone window is wanted; a browser "installed app" may suffice.

**Songs:** bring your own audio files and Guitar Pro/MusicXML tabs. YouTube embeds can be slowed and looped but their audio cannot be analysed in the page. [J]

## Biggest risks

1. Chord and polyphonic feedback wrongly rejecting correct playing: the top complaint about commercial apps. Offer an override and show what was heard.
2. String/fret ambiguity weakening fretboard drills.
3. Unmeasured browser capture and latency on this setup.
4. Song material: automatic transcriptions are error-prone, and accurate tabs are manual or licence-encumbered.

**First spike:** a one-page test showing device list, per-channel level, detected note across all frets (especially E2), and a loopback latency figure, in Firefox and Chromium.

## Unverified

- Any browser behaviour on this machine; round-trip latency on Linux.
- MSD mode state and firmware version of this unit.
- Accuracy figures for clean electric guitar with any method; all "expected accuracy" statements.
- WASM ports of aubio/CREPE.
- Linux support of commercial products (including Rocksmith under Proton).
- Product complaints come from store summaries, review aggregators and search-result summaries, some competitor-sponsored. Trustpilot, chordify.net and some Focusrite help pages refused automated fetches.
- No YouTube links are cited.
