// The guitar input, shared by every page: opens it, listens, and says what is sounding.

import {
  type AudioChunk,
  createAudio,
  listInputs,
  type OpenInput,
  openInput,
} from "../audio/capture";
import { peak, SILENCE_DB, toDb } from "../audio/level";
import { type HeardNote, type LiveSound, NoteTracker } from "../audio/note-tracker";
import { inputProblem } from "./input-problem";
import { Store } from "./store";

export interface SoundingNote {
  midi: number;
  cents: number;
  /** False once it has faded. The note is kept so there's time to read it. */
  sounding: boolean;
}

export interface GuitarView {
  phase: "idle" | "connecting" | "open";
  problem: string | null;
  input: { label: string; deviceId: string };
  inputs: { label: string; deviceId: string }[];
  /** The loudest peak of the last few seconds. */
  peakDb: number;
  noiseDb: number;
  note: SoundingNote | null;
}

export interface Sound {
  chunk: AudioChunk;
  live: LiveSound;
  heard: HeardNote | null;
  audio: AudioContext;
}

/** The front jack on a Scarlett Solo. The browser's default is often the microphone input. */
const GUITAR_INPUT = /input 1|inst/i;
const PEAK_FALL_DB = 0.15;
const STEADY_CHUNKS = 3;

export class Guitar {
  readonly store = new Store<GuitarView>({
    phase: "idle",
    problem: null,
    input: { label: "", deviceId: "" },
    inputs: [],
    peakDb: SILENCE_DB,
    noiseDb: SILENCE_DB,
    note: null,
  });
  audio: AudioContext | null = null;

  private readonly listeners = new Set<(sound: Sound) => void>();
  private open: OpenInput | null = null;
  private tracker: NoteTracker | null = null;
  private steady = { midi: 0, chunks: 0 };

  async connect(deviceId: string | null = null): Promise<void> {
    this.store.set({ phase: "connecting", problem: null });
    try {
      this.audio ??= await createAudio();
      await this.listenTo(this.audio, deviceId);
      await this.preferGuitarInput(this.audio, deviceId);
      this.store.set({ phase: "open" });
    } catch (error) {
      const phase = this.open === null ? "idle" : "open";
      this.store.set({ phase, problem: inputProblem(error) });
    }
  }

  /** Calls back with each chunk of sound until the returned function is called. */
  listen(listener: (sound: Sound) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private async listenTo(audio: AudioContext, deviceId: string | null): Promise<void> {
    const tracker = new NoteTracker(audio.sampleRate);
    const onChunk = (chunk: AudioChunk) => this.take(chunk, tracker, audio);
    const opened = await openInput(audio, deviceId, onChunk, () => this.unplugged());
    this.open?.close();
    this.open = opened;
    this.tracker = tracker;
    const inputs = (await listInputs()).map(({ label, deviceId: id }) => ({ label, deviceId: id }));
    this.store.set({ input: { label: opened.label, deviceId: opened.deviceId }, inputs });
  }

  /** Moves off the microphone input when nobody chose it and the guitar input is there. */
  private async preferGuitarInput(audio: AudioContext, chosen: string | null): Promise<void> {
    const { inputs, input } = this.store.value;
    const guitar = inputs.find(({ label }) => GUITAR_INPUT.test(label));
    if (chosen === null && guitar !== undefined && !GUITAR_INPUT.test(input.label)) {
      await this.listenTo(audio, guitar.deviceId);
    }
  }

  private unplugged(): void {
    this.open = null;
    const problem = "The input was disconnected. Plug it in and connect again.";
    this.store.set({ phase: "idle", problem, note: null });
  }

  private take(chunk: AudioChunk, tracker: NoteTracker, audio: AudioContext): void {
    if (tracker !== this.tracker) {
      return;
    }
    const { live, heard } = tracker.push(chunk.samples, chunk.at);
    const peakDb = Math.max(toDb(peak(chunk.samples)), this.store.value.peakDb - PEAK_FALL_DB);
    this.store.set({ peakDb, noiseDb: live.noiseDb, note: this.steadyNote(live.note) });
    for (const listener of this.listeners) {
      listener({ chunk, live, heard, audio });
    }
  }

  private steadyNote(note: LiveSound["note"]): SoundingNote | null {
    const shown = this.store.value.note;
    if (note === null) {
      this.steady.chunks = 0;
      return shown && { ...shown, sounding: false };
    }
    const same = note.midi === this.steady.midi;
    this.steady = { midi: note.midi, chunks: same ? this.steady.chunks + 1 : 1 };
    return this.steady.chunks < STEADY_CHUNKS ? shown : { ...note, sounding: true };
  }
}
