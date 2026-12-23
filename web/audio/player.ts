// Plays notes through the computer's output. The guitar input can't hear them, so they are never
// taken for your playing.

import { frequencyOf } from "../lib/notes";
import { makePluck } from "./pluck";

export interface TimedNote {
  midi: number;
  /** Seconds from the start of the phrase. */
  at: number;
  seconds: number;
}

const START_SECONDS = 0.05;
const VOLUME = 0.5;

export class Player {
  private volume: GainNode | null = null;
  private playing: AudioBufferSourceNode[] = [];
  /** Sounds made so far, as loops play the same notes many times. */
  private readonly made = new Map<string, AudioBuffer>();

  /** Plays notes now, stopping any still sounding. Gives the audio clock's time at the start. */
  play(audio: AudioContext, notes: TimedNote[]): number {
    this.stop();
    const start = audio.currentTime + START_SECONDS;
    this.playing = notes.map(({ midi, at, seconds }) => {
      const source = new AudioBufferSourceNode(audio, { buffer: this.sound(audio, midi, seconds) });
      source.connect(this.output(audio));
      source.start(start + at);
      return source;
    });
    return start;
  }

  /** Quiet enough that a chord's notes add up without distorting. */
  private output(audio: AudioContext): GainNode {
    if (this.volume === null) {
      this.volume = new GainNode(audio, { gain: VOLUME });
      this.volume.connect(audio.destination);
    }
    return this.volume;
  }

  private sound(audio: AudioContext, midi: number, seconds: number): AudioBuffer {
    const name = `${midi} ${seconds}`;
    const known = this.made.get(name);
    if (known !== undefined) {
      return known;
    }
    const samples = makePluck(frequencyOf(midi), seconds, audio.sampleRate);
    const buffer = audio.createBuffer(1, samples.length, audio.sampleRate);
    buffer.copyToChannel(samples, 0);
    this.made.set(name, buffer);
    return buffer;
  }

  stop(): void {
    for (const source of this.playing) {
      source.stop();
    }
    this.playing = [];
  }
}
