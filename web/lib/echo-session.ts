import { Player, type TimedNote } from "../audio/player";
import {
  countAsRight,
  type EchoRun,
  hearEcho,
  isEchoOver,
  listen,
  nextPhrase,
  phraseItem,
  phraseOf,
  startEcho,
} from "./echo";
import type { Guitar, Sound } from "./guitar";
import { homeChord, randomKey } from "./keys";
import type { PracticeLog } from "./practice-log";
import { remember } from "./review";
import { soundItem, weakSounds } from "./sounds";
import { Store } from "./store";

const NOTE_SECONDS = 0.6;
const LAST_NOTE_SECONDS = 1.2;
const KEY_SECONDS = 1.8;
const RIGHT_SHOWN_MS = 1500;
const HOME_SHOWN_MS = 900;
const RETRY_AFTER_SECONDS = 0.6;

export class EchoSession {
  readonly store = new Store<{ run: EchoRun | null }>({ run: null });

  private readonly player = new Player();
  private id = "";
  private session = 1;
  private listenFrom = Number.POSITIVE_INFINITY;
  private waiting: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly guitar: Guitar,
    readonly log: PracticeLog,
  ) {}

  begin(level: number): void {
    const memories = remember(this.log.store.value.attempts ?? []);
    this.id = `echo-${Date.now()}`;
    this.session = this.log.session();
    this.store.set({
      run: startEcho(
        level,
        randomKey(Math.random, "minor"),
        weakSounds(memories, "minor"),
        Math.random,
      ),
    });
  }

  stop(): void {
    clearTimeout(this.waiting);
    this.player.stop();
    this.store.set({ run: null });
  }

  start(): () => void {
    this.playHome();
    const stopListening = this.guitar.listen((sound) => this.take(sound));
    return () => {
      clearTimeout(this.waiting);
      this.player.stop();
      stopListening();
    };
  }

  playHome(): void {
    const { audio } = this.guitar;
    const { run } = this.store.value;
    if (audio !== null && run !== null) {
      const start = this.player.play(audio, homeChord(run.key, KEY_SECONDS));
      this.listenFrom = start * audio.sampleRate;
    }
  }

  playPhrase(withKey = false): void {
    const { audio } = this.guitar;
    const { run } = this.store.value;
    if (audio === null || run === null || isEchoOver(run)) {
      return;
    }
    clearTimeout(this.waiting);
    const phrase = phraseOf(run);
    const lead = withKey ? KEY_SECONDS : 0;
    const start = this.player.play(audio, [
      ...(withKey ? homeChord(run.key, KEY_SECONDS - 0.3) : []),
      ...timed(phrase, lead),
    ]);
    const turn = start + lead + (phrase.length - 1) * NOTE_SECONDS + NOTE_SECONDS / 2;
    this.listenFrom = turn * audio.sampleRate;
    this.store.set({ run: { ...run, phase: "playing", played: [] } });
    this.waiting = setTimeout(() => this.update(listen), (turn - audio.currentTime) * 1000);
  }

  retry(): void {
    this.update(listen);
  }

  next(): void {
    const { run } = this.store.value;
    if (run === null) {
      return;
    }
    if (run.results.length <= run.at) {
      this.savePhrase(run, false);
    }
    this.moveOn();
  }

  countAsRight(): void {
    this.update(countAsRight);
    const { run } = this.store.value;
    if (run !== null) {
      this.saveAll(run, phraseOf(run), true);
      this.moveOnSoon();
    }
  }

  private take({ heard, audio }: Sound): void {
    const { run } = this.store.value;
    if (heard === null || run === null || heard.pickedAt < this.listenFrom) {
      return;
    }
    if (run.phase === "wrong") {
      this.store.set({ run: listen(run) });
    }
    this.update((now) => hearEcho(now, heard.midi));
    const after = this.store.value.run;
    if (run.phase === "home") {
      this.answerHome(after);
    } else if (after !== null && after.phase !== "listening") {
      this.finishTry(run, after);
      this.listenFrom = heard.knownAt + RETRY_AFTER_SECONDS * audio.sampleRate;
    }
  }

  private answerHome(after: EchoRun | null): void {
    if (after?.phase === "playing") {
      this.waiting = setTimeout(() => this.playPhrase(true), HOME_SHOWN_MS);
    }
  }

  private finishTry(before: EchoRun, after: EchoRun): void {
    if (before.results.length < after.results.length) {
      this.saveAll(after, after.played, after.phase === "right");
    }
    if (after.phase === "right") {
      this.moveOnSoon();
    }
  }

  private moveOnSoon(): void {
    clearTimeout(this.waiting);
    this.waiting = setTimeout(() => this.moveOn(), RIGHT_SHOWN_MS);
  }

  private moveOn(): void {
    this.update(nextPhrase);
    this.playPhrase();
  }

  private saveAll(run: EchoRun, played: number[], right: boolean): void {
    this.savePhrase(run, right);
    const phrase = phraseOf(run);
    const sounds = new Map<string, boolean>();
    phrase.forEach((midi, i) => {
      const item = soundItem(midi, run.key);
      sounds.set(item, (sounds.get(item) ?? true) && played[i] === midi);
    });
    for (const [item, ok] of sounds) {
      const id = `${this.id}-${run.at}-${item}`;
      this.log.add({ id, item, session: this.session, right: ok, seconds: null });
    }
  }

  private savePhrase({ at, level }: EchoRun, right: boolean): void {
    const id = `${this.id}-${at}`;
    this.log.add({ id, item: phraseItem(level), session: this.session, right, seconds: null });
  }

  private update(step: (run: EchoRun) => EchoRun): void {
    const { run } = this.store.value;
    if (run !== null) {
      this.store.set({ run: step(run) });
    }
  }
}

function timed(phrase: number[], from: number): TimedNote[] {
  return phrase.map((midi, i) => ({
    midi,
    at: from + i * NOTE_SECONDS,
    seconds: i === phrase.length - 1 ? LAST_NOTE_SECONDS : NOTE_SECONDS,
  }));
}
