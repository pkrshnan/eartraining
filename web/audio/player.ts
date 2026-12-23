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

export class Player {
  private playing: AudioBufferSourceNode[] = [];

  /** Plays notes now, stopping any still sounding. Gives the audio clock's time at the start. */
  play(audio: AudioContext, notes: TimedNote[]): number {
    this.stop();
    const start = audio.currentTime + START_SECONDS;
    this.playing = notes.map(({ midi, at, seconds }) => {
      const sound = makePluck(frequencyOf(midi), seconds, audio.sampleRate);
      const buffer = audio.createBuffer(1, sound.length, audio.sampleRate);
      buffer.copyToChannel(sound, 0);
      const source = new AudioBufferSourceNode(audio, { buffer });
      source.connect(audio.destination);
      source.start(start + at);
      return source;
    });
    return start;
  }

  stop(): void {
    for (const source of this.playing) {
      source.stop();
    }
    this.playing = [];
  }
}
