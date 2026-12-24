// Turns a stream of short audio chunks into notes. A note starts with a pick: the sound suddenly
// gets louder, or brighter when the last note is still ringing. It is reported once its pitch has
// held still, so the noisy attack and the end of the previous note don't count. Each pick reports
// at most one note. Hammer-ons and pull-offs have no pick, so a clear change of pitch while the
// string is still loud counts as a new note too.
//
// Other strings may ring on through a pick, often louder than the new note. How they would have
// carried on is predicted from the sound just before the pick and taken away, so the pitch found is
// that of whatever the pick added.

import { nearestNote } from "../lib/notes";
import { rms, SILENCE_DB, toDb } from "./level";
import { createPitchDetector, type DetectPitch, type Pitch, WINDOW_SIZE } from "./pitch";
import { Ringing, slideIn, takeAway } from "./ringing";
import { JOIN_CHUNKS, SoftPicks } from "./soft-pick";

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
/** Sooner after a soft pick, as more of those are mistakes. */
const SOFT_GIVE_UP_SECONDS = 0.2;
/** A new note without a pick must differ by this much, more than a bend's first moments. */
const CHANGE_CENTS = 80;
/** And be this close to the last note's loudness, or it's another string ringing on. */
const CHANGE_DROP_DB = 9;
/** Overtones of a fading string, which can be taken for it: an octave, a twelfth, two octaves. */
const OVERTONES = [12, 19, 24];
/** How much sound before a pick to learn the ringing from, and the least that is any use. */
const BEFORE_SIZE = 4096;
const LEAST_BEFORE = 2048;
/** A pick noticed again within this time is still the same one. */
const TWICE_SECONDS = 0.05;
/** How many samples back the prediction looks. */
const ORDER = 512;
/** A pick can begin a little before the chunk it is noticed in. */
const PICK_MARGIN = 512;
/** Something new must be at least this loud against the ringing, or it's an error in predicting. */
const NEW_DB = -20;
/** The same for a note that was ringing already, as most errors sound like one of those. */
const AGAIN_DB = -8;
/** Strings ring on if at least this much of the predicted sound is there after the pick. */
const RINGS_ON = 0.4;
const LOOK_BACK_CHUNKS = 5;
/** The quietest a pick can be, and how far it must stand above the background noise. */
const FLOOR_DB = -55;
const ABOVE_NOISE_DB = 10;

export class NoteTracker {
  private readonly window = new Float32Array(WINDOW_SIZE);
  /** The sound up to now, long enough to learn what is ringing. */
  private readonly history = new Float32Array(BEFORE_SIZE + 4 * PICK_MARGIN);
  private readonly softPicks = new SoftPicks();
  /** Whether the last pick was a soft one, which can only bring a note that isn't ringing yet. */
  private soft = false;
  private ringing: Ringing | null = null;
  /** What the ringing would be over the same stretch as the window. */
  private readonly expected = new Float32Array(WINDOW_SIZE);
  /** Notes from earlier picks that rang on through the last one. */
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

  /** Adds the next chunk. `at` is the position of its first sample on the audio clock. */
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

  /** Waits for the note of a pick that began up to `margin` samples before `at`. */
  private startNote(at: number, margin: number, soft: boolean): void {
    // One pick can be noticed twice. The sound before the second is then the new note itself.
    const waiting = this.pickedAt !== null;
    const twice = waiting && at - (this.pickedAt ?? at) < TWICE_SECONDS * this.sampleRate;
    if (!waiting || (this.soft && !twice)) {
      this.ringing = this.learnRinging(at, margin);
    }
    this.soft = soft;
    this.pickedAt = at;
    this.steady = [];
  }

  /** What was ringing `margin` samples before `at`, carried on up to there. Null if it was quiet. */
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

  private settle(sounding: Pitch | null, audible: boolean, now: number): HeardNote | null {
    const pickedAt = this.pickedAt;
    // Until the window holds only the new note, the pitch is a blend with what came before.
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

  /** The pitch of what the pick added, and whether the strings from before it still ring. */
  private withoutRinging(
    sounding: Pitch | null,
    audible: boolean,
  ): { pitch: Pitch | null; ringsOn: boolean } {
    if (this.ringing === null || !audible) {
      return { pitch: this.soft ? null : sounding, ringsOn: false };
    }
    const { added, share } = takeAway(this.window, this.expected);
    // A string that was stopped or played again is no longer there to take away.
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

  /** Whether a pitch is a note played before or, after a soft pick, an overtone of one. */
  private isRinging(pitch: Pitch | null): boolean {
    if (pitch === null || pitch.frequency <= 0) {
      return false;
    }
    const { midi } = nearestNote(pitch.frequency);
    const same = this.soft ? [0, ...OVERTONES] : [0];
    return this.earlierNotes().some((each) => same.includes(Math.abs(each - midi)));
  }

  /** A note that began without a pick: the pitch moved and stayed there, still loud. */
  private noticeChange(
    pitch: Pitch | null,
    levelDb: number,
    at: number,
    length: number,
  ): HeardNote | null {
    const { last } = this;
    // With several strings ringing, the pitch moves between them without anything being played.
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

/** How far a value stands above the quietest of the last few, which it then joins. */
function jump(recent: number[], value: number): number {
  const quietest = recent.length > 0 ? Math.min(...recent) : SILENCE_DB;
  recent.push(value);
  if (recent.length > LOOK_BACK_CHUNKS) {
    recent.shift();
  }
  return value - quietest;
}
