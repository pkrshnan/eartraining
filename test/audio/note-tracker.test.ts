import { describe, expect, test } from "bun:test";
import { type HeardNote, NoteTracker } from "../../web/audio/note-tracker";
import { allPositions } from "../../web/lib/check";
import { midiAt } from "../../web/lib/notes";
import { type Pluck, play } from "./synth-guitar";

const CHUNK = 512;

function listen(audio: Float32Array, sampleRate: number): HeardNote[] {
  const tracker = new NoteTracker(sampleRate);
  const notes: HeardNote[] = [];
  for (let at = 0; at + CHUNK <= audio.length; at += CHUNK) {
    const { heard } = tracker.push(audio.slice(at, at + CHUNK), at);
    if (heard !== null) {
      notes.push(heard);
    }
  }
  return notes;
}

function inTurn(midis: number[], gap: number, more: Partial<Pluck> = {}): Pluck[] {
  return midis.map((midi, index) => ({ midi, at: 0.3 + index * gap, ...more }));
}

const everyFret = allPositions().map(midiAt);

describe("NoteTracker", () => {
  for (const sampleRate of [48_000, 44_100]) {
    for (const fundamental of [1, 0.4, 0.1]) {
      test(`hears every fret once at ${sampleRate} Hz, fundamental ${fundamental}`, () => {
        const plucks = inTurn(everyFret, 0.5, { fundamental });
        const notes = listen(play(plucks, 0.8 + plucks.length * 0.5, sampleRate), sampleRate);
        expect(notes.map((note) => note.midi)).toEqual(everyFret);
      });
    }
  }

  const run = [69, 67, 64, 62, 60, 62, 64, 67, 69, 72, 69, 67];

  test("keeps up with eighth notes at 100 bpm", () => {
    const notes = listen(play(inTurn(run, 0.3), 4.2, 48_000), 48_000);
    expect(notes.map((note) => note.midi)).toEqual(run);
  });

  test("keeps up with eighth notes at 180 bpm", () => {
    const notes = listen(play(inTurn(run, 1 / 6), 3, 48_000), 48_000);
    expect(notes.map((note) => note.midi)).toEqual(run);
  });

  test("hears notes that flow into each other without a pick", () => {
    const notes = [57, 60, 62, 60, 57, 64];
    const samples = new Float32Array(48_000 * 2.2);
    let phase = 0;
    for (let i = 4800; i < samples.length; i++) {
      const midi = notes[Math.min(notes.length - 1, Math.floor((i - 4800) / 14_400))] ?? 57;
      phase += (2 * Math.PI * 440 * 2 ** ((midi - 69) / 12)) / 48_000;
      samples[i] = 0.1 * (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.3 * Math.sin(3 * phase));
    }
    expect(listen(samples, 48_000).map((note) => note.midi)).toEqual(notes);
  });

  test("reports when the string was picked and is sure within 100 ms", () => {
    const [note] = listen(play([{ midi: 40, at: 0.5 }], 1.5, 48_000), 48_000);
    expect(Math.abs((note?.pickedAt ?? 0) / 48_000 - 0.5)).toBeLessThan(0.012);
    expect(((note?.knownAt ?? 0) - (note?.pickedAt ?? 0)) / 48_000).toBeLessThan(0.1);
  });

  test("measures how far out of tune a note is", () => {
    const [note] = listen(play([{ midi: 45, at: 0.3, cents: 20 }], 1, 48_000), 48_000);
    expect(note?.midi).toBe(45);
    // Stiff strings have sharp overtones, so a few cents above the played pitch is expected.
    expect(Math.abs((note?.cents ?? 0) - 20)).toBeLessThan(10);
  });

  test("hears the same note picked twice as two notes", () => {
    expect(listen(play(inTurn([50, 50], 0.5), 1.5, 48_000), 48_000)).toHaveLength(2);
  });

  // Each note on its own string, all left ringing.
  function ringing(midis: number[], gap: number): Float32Array {
    const seconds = 0.8 + midis.length * gap;
    const strings = midis.map((midi, i) =>
      play([{ midi, at: 0.3 + i * gap, volume: 0.12 }], seconds, 48_000, i === 0 ? 0.0003 : 0),
    );
    return new Float32Array(seconds * 48_000).map((_, i) =>
      strings.reduce((sum, string) => sum + (string[i] ?? 0), 0),
    );
  }

  for (const phrase of [
    [57, 60, 64],
    [57, 64, 60],
    [57, 69, 64],
    [52, 57, 60],
    [57, 60, 57],
    [57, 57, 57],
  ]) {
    test(`hears each note once while the ones before it ring: ${phrase.join(", ")}`, () => {
      const notes = listen(ringing(phrase, 0.4), 48_000);
      expect(notes.map((note) => note.midi)).toEqual(phrase);
    });
  }

  test("hears quiet playing", () => {
    const notes = listen(play([{ midi: 52, at: 0.3, volume: 0.02 }], 1, 48_000), 48_000);
    expect(notes.map((note) => note.midi)).toEqual([52]);
  });

  // Open E and A together repeat 27.5 times a second, which the detector can take for one note.
  test("ignores a pitch below the guitar's range", () => {
    const tracker = new NoteTracker(48_000, () => ({ frequency: 27.5, clarity: 0.99 }));
    const audio = play([{ midi: 40, at: 0.3 }], 1, 48_000);
    for (let at = 0; at + CHUNK <= audio.length; at += CHUNK) {
      const { live, heard } = tracker.push(audio.slice(at, at + CHUNK), at);
      expect(live.note).toBeNull();
      expect(heard).toBeNull();
    }
  });

  test("ignores silence, hiss and a steady hum", () => {
    expect(listen(play([], 3, 48_000), 48_000)).toEqual([]);
    expect(listen(play([], 3, 48_000, 0.01), 48_000)).toEqual([]);
    const hum = new Float32Array(48_000 * 3).map(
      (_, i) => 0.0015 * Math.sin((2 * Math.PI * 60 * i) / 48_000),
    );
    expect(listen(hum, 48_000)).toEqual([]);
  });
});
