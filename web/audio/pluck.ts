const BRIGHTNESS = 0.45;
const PEAK = 0.5;
const FADE_SECONDS = 0.03;

export function makePluck(
  frequency: number,
  seconds: number,
  sampleRate: number,
): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.ceil(seconds * sampleRate));
  const period = sampleRate / frequency - (1 - BRIGHTNESS);
  const whole = Math.floor(period);
  const part = period - whole;
  const random = seeded(1);
  const keep = 0.001 ** (1 / (frequency * 4));
  for (let i = 0; i < out.length; i++) {
    const back = (samples: number) => out[i - samples] ?? 0;
    const start = i < whole ? random() * 2 - 1 : 0;
    const now = back(whole) * (1 - part) + back(whole + 1) * part;
    const before = back(whole + 1) * (1 - part) + back(whole + 2) * part;
    out[i] = start + keep * (BRIGHTNESS * now + (1 - BRIGHTNESS) * before);
  }
  return shape(out, sampleRate);
}

function shape(sound: Float32Array<ArrayBuffer>, sampleRate: number): Float32Array<ArrayBuffer> {
  const loudest = sound.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
  const fade = FADE_SECONDS * sampleRate;
  return sound.map((sample, i) => {
    const end = Math.min(1, (sound.length - i) / fade);
    return (sample / loudest) * PEAK * end;
  });
}

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}
