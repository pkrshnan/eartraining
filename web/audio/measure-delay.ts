// Plays a few sweeps and listens for them. The Scarlett offers a loopback input that carries
// what the computer is playing, so no cable is needed; without one, the current input is used.

import { type AudioChunk, listInputs, openInput } from "./capture";
import { findSweep, makeSweep, median } from "./delay";
import { Recorder } from "./recorder";

export interface Delay {
  ms: number;
  /** The gap between the shortest and longest of the tries. */
  spreadMs: number;
  tries: number;
  input: string;
}

const TRIES = 5;
const LISTEN_SECONDS = 0.5;
const LOOPBACK = /scarlett.*(monitor|loopback)/i;

/** Null when the sweep never came back, usually because the input can't hear the output. */
export async function measureDelay(audio: AudioContext, inputId: string): Promise<Delay | null> {
  const recorder = new Recorder(audio.sampleRate, 2);
  const loopback = (await listInputs()).find((device) => LOOPBACK.test(device.label));
  const onChunk = (chunk: AudioChunk) => recorder.push(chunk);
  const input = await openInput(audio, loopback?.deviceId ?? inputId, onChunk);
  try {
    await wait(300);
    const delays: number[] = [];
    for (let i = 0; i < TRIES; i++) {
      const found = await oneTry(audio, recorder);
      if (found !== null) {
        delays.push((found / audio.sampleRate) * 1000);
      }
    }
    return delays.length < 3 ? null : summarise(delays, input.label);
  } finally {
    input.close();
  }
}

function summarise(delays: number[], input: string): Delay {
  const spreadMs = Math.max(...delays) - Math.min(...delays);
  return { ms: median(delays), spreadMs, tries: delays.length, input };
}

async function oneTry(audio: AudioContext, recorder: Recorder): Promise<number | null> {
  const sweep = makeSweep(audio.sampleRate);
  const buffer = audio.createBuffer(1, sweep.length, audio.sampleRate);
  buffer.copyToChannel(sweep, 0);
  const player = new AudioBufferSourceNode(audio, { buffer });
  player.connect(audio.destination);
  const playAt = audio.currentTime + 0.1;
  player.start(playAt);
  await wait((LISTEN_SECONDS + 0.2) * 1000);
  const from = Math.round(playAt * audio.sampleRate);
  return findSweep(recorder.between(from, from + LISTEN_SECONDS * audio.sampleRate), sweep);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
