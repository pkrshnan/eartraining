import { LAST_FRET, midiAt, type Position, STRINGS } from "./notes";
import { dueItems, type Memory } from "./review";

export interface Prompt {
  string: number;
  pitch: number;
}

export interface Answer {
  prompt: Prompt;
  right: boolean;
  seconds: number | null;
}

export type RunKind = "test" | "review" | "new";

export interface Run {
  kind: RunKind;
  prompts: Prompt[];
  answers: Answer[];
  at: number;
  shown: boolean;
  wrong: number | null;
}

export const FAST_SECONDS = 3;
const LEARNING_ORDER = [0, 5, 7, 9, 2, 4, 11, 6, 10, 1, 3, 8];
const NATURALS = 7;
const TEST_NOTES_PER_STRING = 2;
const LOW_TO_HIGH = STRINGS.map((_, string) => string).reverse();

export function itemOf({ string, pitch }: Prompt): string {
  return `note:${string + 1}:${pitch}`;
}

function promptOf(item: string): Prompt | null {
  const [, string, pitch] = item.match(/^note:([1-6]):(\d{1,2})$/) ?? [];
  return string === undefined ? null : { string: Number(string) - 1, pitch: Number(pitch) };
}

export function placesOf({ string, pitch }: Prompt): Position[] {
  const frets = Array.from({ length: LAST_FRET + 1 }, (_, fret) => ({ string, fret }));
  return frets.filter((position) => midiAt(position) % 12 === pitch);
}

export function testPrompts(random: () => number): Prompt[] {
  const naturals = LEARNING_ORDER.slice(0, NATURALS);
  const prompts = LOW_TO_HIGH.flatMap((string) =>
    shuffle(naturals, random)
      .slice(0, TEST_NOTES_PER_STRING)
      .map((pitch) => ({ string, pitch })),
  );
  return shuffle(prompts, random);
}

export function reviewPrompts(memories: Map<string, Memory>, session: number): Prompt[] {
  return dueItems(memories, session)
    .map(promptOf)
    .filter((prompt) => prompt !== null);
}

export function nextPitch(memories: Map<string, Memory>): number | null {
  const isNew = (pitch: number) =>
    LOW_TO_HIGH.some((string) => !memories.has(itemOf({ string, pitch })));
  return LEARNING_ORDER.find(isNew) ?? null;
}

export function newPrompts(pitch: number): Prompt[] {
  return LOW_TO_HIGH.map((string) => ({ string, pitch }));
}

export function startRun(kind: RunKind, prompts: Prompt[]): Run {
  return { kind, prompts, answers: [], at: 0, shown: false, wrong: null };
}

export function isAnswered(run: Run): boolean {
  return run.answers.length > run.at;
}

export function isOver(run: Run): boolean {
  return run.at >= run.prompts.length;
}

export function hearNote(run: Run, midi: number, seconds: number): Run {
  const prompt = run.prompts[run.at];
  if (prompt === undefined || isAnswered(run)) {
    return run;
  }
  if (!placesOf(prompt).some((position) => midiAt(position) === midi)) {
    return { ...run, wrong: midi };
  }
  const right = !run.shown && seconds <= FAST_SECONDS;
  return answer(run, { prompt, right, seconds: run.shown ? null : seconds });
}

export function show(run: Run): Run {
  return isAnswered(run) ? run : { ...run, shown: true };
}

export function skip(run: Run): Run {
  const prompt = run.prompts[run.at];
  if (prompt === undefined || isAnswered(run)) {
    return run;
  }
  return answer(run, { prompt, right: false, seconds: null });
}

export function advance(run: Run): Run {
  const last = run.answers[run.at];
  if (last === undefined) {
    return run;
  }
  const again = !last.right && run.kind !== "test" && !isRepeat(run);
  const prompts = again ? [...run.prompts, last.prompt] : run.prompts;
  return { ...run, prompts, at: run.at + 1, shown: false, wrong: null };
}

export function overrule(run: Run): Run {
  const last = run.answers.at(-1);
  if (last === undefined) {
    return run;
  }
  const answers = [...run.answers.slice(0, -1), { ...last, right: !last.right }];
  const queued = run.prompts.at(-1);
  const repeats = run.at >= run.answers.length && run.prompts.length > run.answers.length;
  const drop = !last.right && repeats && queued !== undefined && queued === last.prompt;
  return { ...run, answers, prompts: drop ? run.prompts.slice(0, -1) : run.prompts };
}

export function firstAnswers(run: Run): Answer[] {
  const seen = new Set<string>();
  return run.answers.filter(({ prompt }) => {
    const item = itemOf(prompt);
    const first = !seen.has(item);
    seen.add(item);
    return first;
  });
}

function answer(run: Run, given: Answer): Run {
  return { ...run, answers: [...run.answers, given], wrong: null };
}

function isRepeat(run: Run): boolean {
  const prompt = run.prompts[run.at];
  const item = prompt && itemOf(prompt);
  return run.prompts.slice(0, run.at).some((earlier) => itemOf(earlier) === item);
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  return items
    .map((item) => ({ item, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
}
