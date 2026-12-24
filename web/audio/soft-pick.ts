// Notices soft picks under strings that are ringing already. They make the sound no louder or
// brighter, but it stops going the way the ringing would have. Soft picks swell up from the low
// end, so this works at a quarter of the sample rate, which makes it cheap enough to do all the time.

import { rms, toDb } from "./level";
import { Ringing, slideIn, takeAway } from "./ringing";

const SLOWER = 4;
const BEFORE_SIZE = 1024;
const ORDER = 128;
/** Something joins the ringing if it stands this high against it for a few chunks in a row. */
const JOIN_DB = -3;
export const JOIN_CHUNKS = 2;
/** Chunks before the prediction is made afresh, as it drifts. */
const REFIT = 2;

export class SoftPicks {
  private readonly history = new Float32Array(BEFORE_SIZE);
  private ringing: Ringing | null = null;
  private chunks = 0;
  private joining = 0;

  /** Adds the next chunk. `since` is how many samples ago the last pick was, or 0 to not look. */
  notice(chunk: Float32Array, since: number, gateDb: number): boolean {
    const slow = slowed(chunk);
    const joins = this.predict(since) && this.joins(slow, gateDb);
    this.joining = joins ? this.joining + 1 : 0;
    slideIn(this.history, slow);
    return this.joining >= JOIN_CHUNKS;
  }

  /** Makes sure there is a prediction, if there has been enough sound since the last pick. */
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
