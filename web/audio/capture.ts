// Opens an audio input with the browser's voice processing switched off, and delivers it in
// chunks. Echo cancelling and noise suppression are built for calls and would eat held notes.

import { atBase } from "../lib/base";

export interface AudioChunk {
  samples: Float32Array<ArrayBuffer>;
  /** Position of the first sample on the audio clock. */
  at: number;
}

export interface OpenInput {
  label: string;
  deviceId: string;
  close: () => void;
}

const WORKLET = "/capture-worklet.js";

export async function createAudio(): Promise<AudioContext> {
  const audio = new AudioContext({ latencyHint: "interactive" });
  await audio.audioWorklet.addModule(atBase(WORKLET));
  await audio.resume();
  return audio;
}

export async function openInput(
  audio: AudioContext,
  deviceId: string | null,
  onChunk: (chunk: AudioChunk) => void,
  onUnplugged?: () => void,
): Promise<OpenInput> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      ...(deviceId === null ? {} : { deviceId: { exact: deviceId } }),
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
    },
  });
  const source = audio.createMediaStreamSource(stream);
  const capture = new AudioWorkletNode(audio, "capture", { numberOfOutputs: 0 });
  capture.port.onmessage = (event: MessageEvent<AudioChunk>) => onChunk(event.data);
  source.connect(capture);
  const track = stream.getAudioTracks()[0];
  track?.addEventListener("ended", () => onUnplugged?.());
  return {
    label: track?.label ?? "",
    deviceId: track?.getSettings().deviceId ?? "",
    close: () => {
      capture.port.onmessage = null;
      source.disconnect();
      for (const each of stream.getTracks()) {
        each.stop();
      }
    },
  };
}

export async function listInputs(): Promise<MediaDeviceInfo[]> {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((device) => device.kind === "audioinput");
}
