// Turns a stream of short audio chunks into notes. A note starts with a pick: the sound suddenly
// gets louder, or brighter when the last note is still ringing. It is reported once its pitch has
// held still, so the noisy attack and the end of the previous note don't count. Each pick reports
// at most one note. Hammer-ons and pull-offs have no pick, so a clear change of pitch while the
// string is still loud counts as a new note too.

import { nearestNote } from "../lib/notes";
import { rms, SILENCE_DB, toDb } from "./level";
import { createPitchDetector, type DetectPitch, type Pitch, WINDOW_SIZE } from "./pitch";

export interface HeardNote {
  midi: number;
  cents: number;
  clarity: number;
  /** Sample positions on the audio clock: when the string was picked, and when we were sure. */
  pickedAt: number;
  knownAt: number;
}

/** What is sounding right now, for the live display. `note` is null in silence or noise. */
export interface LiveSound {
  levelDb: number;
  noiseDb: number;
  /** Whether it stands above the background noise. */
  audible: boolean;
  note: { midi: number; cents: number } | null;
}

const MIN_CLARITY = 0.9;
/** Just under drop D. Strings ringing together can look like one far lower note. */
const LOWEST_HZ = 70;
/** A pick is a jump of this much over the quietest of the last few chunks. */
const PICK_JUMP_DB = 6;
/** The same for treble alone. Higher, because fingers sliding on strings are bright too. */
const PICK_CLICK_DB = 10;
const PICK_GAP_SECONDS = 0.08;
/** Frames in a row that must agree, within this many cents of each other. */
const STEADY_FRAMES = 4;
const STEADY_CENTS = 35;
const GIVE_UP_SECONDS = 0.6;
/** A new note without a pick must differ by this much, more than a bend's first moments. */
const CHANGE_CENTS = 80;
/** And be this close to the last note's loudness, or it's another string ringing on. */
const CHANGE_DROP_DB = 9;
/** Overtones of a fading string, which can be taken for it: an octave, a twelfth, two octaves. */
const OVERTONES = [12, 19, 24];
const LOOK_BACK_CHUNKS = 5;
/** The quietest a pick can be, and how far it must stand above the background noise. */
const FLOOR_DB = -55;
const ABOVE_NOISE_DB = 10;

export class NoteTracker {
  private readonly window = new Float32Array(WINDOW_SIZE);
  private readonly recentLevels: number[] = [];
  private readonly recentTreble: number[] = [];
  private lastSample = 0;
  private noiseDb = FLOOR_DB - ABOVE_NOISE_DB;
  private pickedAt: number | null = null;
  private lastPick = Number.NEGATIVE_INFINITY;
  private steady: number[] = [];
  private last: { midi: number; levelDb: number } | null = null;
  private changing: { midi: number; frames: number; from: number } | null = null;

  constructor(
    private readonly sampleRate: number,
    private readonly detect: DetectPitch = createPitchDetector(),
  ) {}

  /** Adds the next chunk. `at` is the position of its first sample on the audio clock. */
  push(chunk: Float32Array, at: number): { live: LiveSound; heard: HeardNote | null } {
    const levelDb = toDb(rms(chunk));
    this.slide(chunk);
    this.noticePick(levelDb, this.trebleDb(chunk), at);
    this.followNoise(levelDb);
    const audible = levelDb > this.gateDb();
    const pitch = audible ? this.detect(this.window, this.sampleRate) : null;
    const clear = pitch !== null && isNote(pitch) ? pitch : null;
    const heard =
      this.settle(clear, at + chunk.length) ?? this.noticeChange(clear, levelDb, at, chunk.length);
    if (heard !== null) {
      this.last = { midi: heard.midi, levelDb };
      this.changing = null;
    }
    const note = clear === null ? null : nearestNote(clear.frequency);
    return { live: { levelDb, noiseDb: this.noiseDb, audible, note }, heard };
  }

  private gateDb(): number {
    return Math.max(FLOOR_DB, this.noiseDb + ABOVE_NOISE_DB);
  }

  private slide(chunk: Float32Array): void {
    this.window.copyWithin(0, chunk.length);
    this.window.set(chunk, this.window.length - chunk.length);
  }

  private noticePick(levelDb: number, trebleDb: number, at: number): void {
    const louder = jump(this.recentLevels, levelDb) > PICK_JUMP_DB;
    const brighter = jump(this.recentTreble, trebleDb) > PICK_CLICK_DB;
    const rested = at - this.lastPick > PICK_GAP_SECONDS * this.sampleRate;
    if (rested && levelDb > this.gateDb() && (louder || brighter)) {
      this.pickedAt = at;
      this.lastPick = at;
      this.steady = [];
    }
  }

  /** The loudness of the change from sample to sample, which favours the click of a pick. */
  private trebleDb(chunk: Float32Array): number {
    const changes = new Float32Array(chunk.length);
    for (let i = 0; i < chunk.length; i++) {
      const sample = chunk[i] ?? 0;
      changes[i] = sample - this.lastSample;
      this.lastSample = sample;
    }
    return toDb(rms(changes));
  }

  /** The background level: drops at once, rises slowly, and ignores anything as loud as a note. */
  private followNoise(levelDb: number): void {
    if (levelDb < this.noiseDb) {
      this.noiseDb = Math.max(SILENCE_DB, levelDb);
    } else if (levelDb < this.gateDb()) {
      this.noiseDb += (levelDb - this.noiseDb) * 0.02;
    }
  }

  private settle(pitch: Pitch | null, now: number): HeardNote | null {
    const pickedAt = this.pickedAt;
    // Until the window holds only the new note, the pitch is a blend with what came before.
    if (pickedAt === null || now - pickedAt < WINDOW_SIZE) {
      return null;
    }
    if (now - pickedAt > GIVE_UP_SECONDS * this.sampleRate) {
      this.pickedAt = null;
      return null;
    }
    if (pitch === null) {
      this.steady = [];
      return null;
    }
    return this.agree(pitch, pickedAt, now);
  }

  /** A note that began without a pick: the pitch moved and stayed there, still loud. */
  private noticeChange(
    pitch: Pitch | null,
    levelDb: number,
    at: number,
    length: number,
  ): HeardNote | null {
    const { last } = this;
    if (this.pickedAt !== null || pitch === null || last === null) {
      this.changing = null;
      return null;
    }
    const { midi, cents } = nearestNote(pitch.frequency);
    const moved = Math.abs((midi - last.midi) * 100 + cents) >= CHANGE_CENTS;
    const overtone = OVERTONES.includes(Math.abs(midi - last.midi));
    if (!moved || overtone || levelDb < last.levelDb - CHANGE_DROP_DB) {
      this.changing = null;
      return null;
    }
    const same = this.changing?.midi === midi ? this.changing : { midi, frames: 0, from: at };
    this.changing = { ...same, frames: same.frames + 1 };
    const { frames, from } = this.changing;
    const { clarity } = pitch;
    return frames < STEADY_FRAMES
      ? null
      : { midi, cents, clarity, pickedAt: from, knownAt: at + length };
  }

  private agree(pitch: Pitch, pickedAt: number, now: number): HeardNote | null {
    const first = this.steady[0];
    if (first !== undefined && Math.abs(1200 * Math.log2(pitch.frequency / first)) > STEADY_CENTS) {
      this.steady = [];
    }
    this.steady.push(pitch.frequency);
    if (this.steady.length < STEADY_FRAMES) {
      return null;
    }
    const middle = [...this.steady].sort((a, b) => a - b)[STEADY_FRAMES >> 1] ?? pitch.frequency;
    this.pickedAt = null;
    this.steady = [];
    return { ...nearestNote(middle), clarity: pitch.clarity, pickedAt, knownAt: now };
  }
}

function isNote({ frequency, clarity }: Pitch): boolean {
  return clarity >= MIN_CLARITY && frequency >= LOWEST_HZ;
}

/** How far a value stands above the quietest of the last few, which it then joins. */
function jump(recent: number[], value: number): number {
  const quietest = recent.length > 0 ? Math.min(...recent) : SILENCE_DB;
  recent.push(value);
  if (recent.length > LOOK_BACK_CHUNKS) {
    recent.shift();
  }
  return value - quietest;
}
