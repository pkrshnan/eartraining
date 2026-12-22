// Runs on the browser's audio thread. Gathers the input into chunks and posts each with its
// position on the audio clock, so timing stays exact however late the page gets to it.

declare const currentFrame: number;
declare function registerProcessor(name: string, processor: unknown): void;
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
    // Blocks are 128 samples and the chunk is a multiple of that, so they always fit.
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
