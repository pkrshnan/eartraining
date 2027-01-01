export class Ringing {
  private readonly mix: Float64Array;
  private readonly recent: Float64Array;

  constructor(before: Float32Array, order: number) {
    this.mix = burg(before, Math.min(order, before.length >> 2));
    this.recent = Float64Array.from(before.subarray(before.length - this.mix.length));
  }

  next(length: number): Float32Array {
    const { mix, recent } = this;
    const order = mix.length;
    const sound = new Float64Array(order + length);
    sound.set(recent);
    for (let i = order; i < sound.length; i++) {
      let sample = 0;
      for (let back = 0; back < order; back++) {
        sample += (mix[back] as number) * (sound[i - 1 - back] as number);
      }
      sound[i] = sample;
    }
    recent.set(sound.subarray(length));
    return Float32Array.from(sound.subarray(order));
  }
}

function burg(sound: Float32Array, order: number): Float64Array {
  const forward = Float64Array.from(sound);
  const backward = Float64Array.from(sound);
  const mix = new Float64Array(order);
  const previous = new Float64Array(order);
  for (let step = 0; step < order; step++) {
    let shared = 0;
    let total = 0;
    for (let i = step + 1; i < sound.length; i++) {
      const ahead = forward[i] as number;
      const behind = backward[i - 1] as number;
      shared += ahead * behind;
      total += ahead * ahead + behind * behind;
    }
    if (total <= 0) {
      break;
    }
    const reflection = (2 * shared) / total;
    previous.set(mix);
    for (let i = 0; i < step; i++) {
      mix[i] = (previous[i] as number) - reflection * (previous[step - 1 - i] as number);
    }
    mix[step] = reflection;
    for (let i = sound.length - 1; i > step; i--) {
      const ahead = forward[i] as number;
      const behind = backward[i - 1] as number;
      forward[i] = ahead - reflection * behind;
      backward[i] = behind - reflection * ahead;
    }
  }
  return mix;
}

export function takeAway(
  sound: Float32Array,
  part: Float32Array,
): { added: Float32Array; share: number } {
  let shared = 0;
  let whole = 0;
  for (let i = 0; i < sound.length; i++) {
    shared += (sound[i] ?? 0) * (part[i] ?? 0);
    whole += (part[i] ?? 0) ** 2;
  }
  const share = whole > 0 ? Math.max(0, Math.min(1, shared / whole)) : 0;
  return { added: sound.map((sample, i) => sample - share * (part[i] ?? 0)), share };
}

export function slideIn(window: Float32Array, chunk: Float32Array): void {
  window.copyWithin(0, chunk.length);
  window.set(chunk, window.length - chunk.length);
}
