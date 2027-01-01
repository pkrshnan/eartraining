import { type AudioChunk, listInputs, openInput } from "./capture";
import { findSweep, makeSweep, median } from "./delay";
import { Recorder } from "./recorder";

export interface Delay {
  ms: number;
  spreadMs: number;
  tries: number;
  input: string;
}

const TRIES = 5;
const LISTEN_SECONDS = 0.5;
// why: the Scarlett has a loopback input carrying what the computer plays
const LOOPBACK = /scarlett.*(monitor|loopback)/i;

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
