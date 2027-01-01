import { rms, toDb } from "./level";
import { Ringing, slideIn, takeAway } from "./ringing";

const SLOWER = 4;
const BEFORE_SIZE = 1024;
const ORDER = 128;
const JOIN_DB = -3;
export const JOIN_CHUNKS = 2;
const REFIT = 2;

export class SoftPicks {
  private readonly history = new Float32Array(BEFORE_SIZE);
  private ringing: Ringing | null = null;
  private chunks = 0;
  private joining = 0;

  notice(chunk: Float32Array, since: number, gateDb: number): boolean {
    const slow = slowed(chunk);
    const joins = this.predict(since) && this.joins(slow, gateDb);
    this.joining = joins ? this.joining + 1 : 0;
    slideIn(this.history, slow);
    return this.joining >= JOIN_CHUNKS;
  }

  private predict(since: number): boolean {
    if (since < BEFORE_SIZE * SLOWER) {
      this.ringing = null;
      return false;
    }
    if (this.ringing === null || (this.chunks >= REFIT && this.joining === 0)) {
      this.ringing = new Ringing(this.history, ORDER);
      this.chunks = 0;
    }
    this.chunks++;
    return true;
  }

  private joins(chunk: Float32Array, gateDb: number): boolean {
    const expected = this.ringing?.next(chunk.length) ?? chunk;
    const addedDb = toDb(rms(takeAway(chunk, expected).added));
    const expectedDb = toDb(rms(expected));
    return expectedDb > gateDb && addedDb > gateDb && addedDb > expectedDb + JOIN_DB;
  }
}

function slowed(chunk: Float32Array): Float32Array {
  return new Float32Array(chunk.length / SLOWER).map((_, i) => {
    const from = i * SLOWER;
    return chunk.subarray(from, from + SLOWER).reduce((sum, sample) => sum + sample, 0) / SLOWER;
  });
}
