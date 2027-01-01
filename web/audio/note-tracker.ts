import { nearestNote } from "../lib/notes";
import { rms, SILENCE_DB, toDb } from "./level";
import { createPitchDetector, type DetectPitch, type Pitch, WINDOW_SIZE } from "./pitch";
import { Ringing, slideIn, takeAway } from "./ringing";
import { JOIN_CHUNKS, SoftPicks } from "./soft-pick";

export interface HeardNote {
  midi: number;
  cents: number;
  clarity: number;
  pickedAt: number;
  knownAt: number;
}

export interface LiveSound {
  levelDb: number;
  noiseDb: number;
  audible: boolean;
  note: { midi: number; cents: number } | null;
}

const MIN_CLARITY = 0.9;
const LOWEST_HZ = 70;
const PICK_JUMP_DB = 6;
const PICK_CLICK_DB = 10;
const PICK_GAP_SECONDS = 0.08;
const STEADY_FRAMES = 4;
const STEADY_CENTS = 35;
const GIVE_UP_SECONDS = 0.6;
const SOFT_GIVE_UP_SECONDS = 0.2;
const CHANGE_CENTS = 80;
const CHANGE_DROP_DB = 9;
const OVERTONES = [12, 19, 24];
const BEFORE_SIZE = 4096;
const LEAST_BEFORE = 2048;
const TWICE_SECONDS = 0.05;
const ORDER = 512;
const PICK_MARGIN = 512;
const NEW_DB = -20;
const AGAIN_DB = -8;
const RINGS_ON = 0.4;
const LOOK_BACK_CHUNKS = 5;
const FLOOR_DB = -55;
const ABOVE_NOISE_DB = 10;

export class NoteTracker {
  private readonly window = new Float32Array(WINDOW_SIZE);
  private readonly history = new Float32Array(BEFORE_SIZE + 4 * PICK_MARGIN);
  private readonly softPicks = new SoftPicks();
  private soft = false;
  private ringing: Ringing | null = null;
  private readonly expected = new Float32Array(WINDOW_SIZE);
  private ringingNotes: number[] = [];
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

  push(chunk: Float32Array, at: number): { live: LiveSound; heard: HeardNote | null } {
    const levelDb = toDb(rms(chunk));
    slideIn(this.window, chunk);
    this.noticePick(chunk, levelDb, at);
    slideIn(this.history, chunk);
    slideIn(this.expected, this.ringing?.next(chunk.length) ?? new Float32Array(chunk.length));
    this.followNoise(levelDb);
    const audible = levelDb > this.gateDb();
    const pitch = audible ? this.detect(this.window, this.sampleRate) : null;
    const clear = pitch !== null && isNote(pitch) ? pitch : null;
    const heard =
      this.settle(clear, audible, at + chunk.length) ??
      this.noticeChange(clear, levelDb, at, chunk.length);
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

  private noticePick(chunk: Float32Array, levelDb: number, at: number): void {
    const louder = jump(this.recentLevels, levelDb) > PICK_JUMP_DB;
    const brighter = jump(this.recentTreble, this.trebleDb(chunk)) > PICK_CLICK_DB;
    const watching = this.pickedAt === null && this.last !== null;
    const softly = this.softPicks.notice(chunk, watching ? at - this.lastPick : 0, this.gateDb());
    const rested = this.soft || at - this.lastPick > PICK_GAP_SECONDS * this.sampleRate;
    if (levelDb <= this.gateDb()) {
      return;
    }
    if (rested && (louder || brighter)) {
      this.startNote(at, PICK_MARGIN, false);
      this.lastPick = at;
    } else if (softly) {
      this.startNote(at, PICK_MARGIN + (JOIN_CHUNKS - 1) * chunk.length, true);
    }
  }

  private startNote(at: number, margin: number, soft: boolean): void {
    const waiting = this.pickedAt !== null;
    const twice = waiting && at - (this.pickedAt ?? at) < TWICE_SECONDS * this.sampleRate;
    if (!waiting || (this.soft && !twice)) {
      this.ringing = this.learnRinging(at, margin);
    }
    this.soft = soft;
    this.pickedAt = at;
    this.steady = [];
  }

  private learnRinging(at: number, margin: number): Ringing | null {
    const length = Math.min(BEFORE_SIZE, at - margin - this.lastPick - PICK_MARGIN);
    if (length < LEAST_BEFORE) {
      return null;
    }
    const end = this.history.length - margin;
    const before = this.history.subarray(end - length, end);
    if (toDb(rms(before)) < this.gateDb()) {
      return null;
    }
    const ringing = new Ringing(before, ORDER);
    ringing.next(margin);
    return ringing;
  }

  private trebleDb(chunk: Float32Array): number {
    const changes = new Float32Array(chunk.length);
    for (let i = 0; i < chunk.length; i++) {
      const sample = chunk[i] ?? 0;
      changes[i] = sample - this.lastSample;
      this.lastSample = sample;
    }
    return toDb(rms(changes));
  }

  private followNoise(levelDb: number): void {
    if (levelDb < this.noiseDb) {
      this.noiseDb = Math.max(SILENCE_DB, levelDb);
    } else if (levelDb < this.gateDb()) {
      this.noiseDb += (levelDb - this.noiseDb) * 0.02;
    }
  }

  private settle(sounding: Pitch | null, audible: boolean, now: number): HeardNote | null {
    const pickedAt = this.pickedAt;
    if (pickedAt === null || now - pickedAt < WINDOW_SIZE) {
      return null;
    }
    const wait = this.soft ? SOFT_GIVE_UP_SECONDS : GIVE_UP_SECONDS;
    if (now - pickedAt > wait * this.sampleRate) {
      this.pickedAt = null;
      this.ringing = null;
      return null;
    }
    const { pitch, ringsOn } = this.withoutRinging(sounding, audible);
    if (pitch === null) {
      this.steady = [];
      return null;
    }
    const heard = this.agree(pitch, pickedAt, now);
    if (heard !== null) {
      this.lastPick = pickedAt;
      this.ringing = null;
      this.ringingNotes = ringsOn ? this.earlierNotes().filter((midi) => midi !== heard.midi) : [];
    }
    return heard;
  }

  private withoutRinging(
    sounding: Pitch | null,
    audible: boolean,
  ): { pitch: Pitch | null; ringsOn: boolean } {
    if (this.ringing === null || !audible) {
      return { pitch: this.soft ? null : sounding, ringsOn: false };
    }
    const { added, share } = takeAway(this.window, this.expected);
    const ringsOn = share >= RINGS_ON;
    const pitch = ringsOn ? this.pitchOfAdded(added) : sounding;
    return { pitch: this.soft && this.isRinging(pitch) ? null : pitch, ringsOn };
  }

  private pitchOfAdded(added: Float32Array): Pitch | null {
    const pitch = this.detect(added, this.sampleRate);
    const addedDb = toDb(rms(added)) - toDb(rms(this.expected));
    const least = this.isRinging(pitch) ? AGAIN_DB : NEW_DB;
    return isNote(pitch) && addedDb > least ? pitch : null;
  }

  private earlierNotes(): number[] {
    return this.last === null ? [] : [...this.ringingNotes, this.last.midi];
  }

  private isRinging(pitch: Pitch | null): boolean {
    if (pitch === null || pitch.frequency <= 0) {
      return false;
    }
    const { midi } = nearestNote(pitch.frequency);
    const same = this.soft ? [0, ...OVERTONES] : [0];
    return this.earlierNotes().some((each) => same.includes(Math.abs(each - midi)));
  }

  private noticeChange(
    pitch: Pitch | null,
    levelDb: number,
    at: number,
    length: number,
  ): HeardNote | null {
    const { last } = this;
    const several = this.ringingNotes.length > 0;
    if (this.pickedAt !== null || pitch === null || last === null || several) {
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

function jump(recent: number[], value: number): number {
  const quietest = recent.length > 0 ? Math.min(...recent) : SILENCE_DB;
  recent.push(value);
  if (recent.length > LOOK_BACK_CHUNKS) {
    recent.shift();
  }
  return value - quietest;
}
