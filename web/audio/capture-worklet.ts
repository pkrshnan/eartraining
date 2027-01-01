declare const currentFrame: number;
declare function registerProcessor(name: string, processor: unknown): void;
// why: Web Audio delivers blocks of 128 samples, so a chunk must be a multiple of that
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

const CHUNK_SIZE = 512;

class CaptureProcessor extends AudioWorkletProcessor {
  private chunk = new Float32Array(CHUNK_SIZE);
  private filled = 0;
  private startedAt = 0;

  process(inputs: Float32Array[][]): boolean {
    const input = inputs[0]?.[0];
    if (input === undefined) {
      return true;
    }
    if (this.filled === 0) {
      this.startedAt = currentFrame;
    }
    this.chunk.set(input, this.filled);
    this.filled += input.length;
    if (this.filled >= CHUNK_SIZE) {
      this.port.postMessage({ samples: this.chunk, at: this.startedAt }, [this.chunk.buffer]);
      this.chunk = new Float32Array(CHUNK_SIZE);
      this.filled = 0;
    }
    return true;
  }
}

registerProcessor("capture", CaptureProcessor);
