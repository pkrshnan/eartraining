// The ear page's steps, in the order to learn them, and how far you've got with each.

import { LEVELS, PHRASES } from "./echo";
import { KEY_QUESTIONS, keyLesson } from "./key-lesson";
import { type Lesson, levelsPassed } from "./lesson";
import { MATCH_QUESTIONS, matchLesson } from "./match-lesson";
import type { Attempt } from "./review";
import { SOUND_QUESTIONS, soundLesson } from "./sound-lesson";

export interface EarStep {
  id: string;
  title: string;
  /** How to do it, for someone who never has. */
  how: string[];
  levels: string[];
  questions: number;
  /** Null for the phrases, which run differently. */
  lesson: Lesson | null;
  /** The start of the item its results are saved under. */
  item: string;
}

export const EAR_STEPS: EarStep[] = [
  {
    ...stepFor(matchLesson, MATCH_QUESTIONS),
    how: [
      "You hear one note. Hum it and hold it, then slide along the string until your guitar matches your voice.",
      "Stay on a note for a moment and you'll be told whether to go higher or lower. When it's right, the two sound like one.",
    ],
  },
  {
    ...stepFor(keyLesson, KEY_QUESTIONS),
    how: [
      "A key is a home note and the notes that fit around it. Home is where the music could stop. While the loop plays, try one note at a time up the low E string: most rub or hang in the air, and one settles.",
      "Then find the third. If the note 3 frets above home fits, the key is minor. If 4 frets fits, it's major.",
    ],
  },
  {
    ...stepFor(soundLesson, SOUND_QUESTIONS),
    how: [
      "Count the notes of a key from home and each gets a number. ♭ means one fret lower. A number feels the same in every key: 5 is always open and steady.",
      "You hear the home chord, then one note. Find its number on the neck and play it. Afterwards the note moves to home, so you hear where it wanted to go.",
    ],
  },
  {
    id: "phrases",
    title: "Play back phrases",
    how: [
      "Find home first. Then you hear a phrase, and play it back in any octave.",
      "Take it one note at a time: did it go up or down, and by a step or a jump? Then use the numbers.",
    ],
    levels: LEVELS.map(({ name }) => name),
    questions: PHRASES,
    lesson: null,
    item: "phrase:minor:",
  },
];

function stepFor(lesson: Lesson, questions: number): Omit<EarStep, "how"> {
  const { id, title, levels } = lesson;
  return { id, title, levels, questions, lesson, item: `ear:${id}:` };
}

export function passedLevels(step: EarStep, attempts: Attempt[]): number {
  return levelsPassed(attempts, step.item, step.questions);
}

/** The first step with nothing passed yet, then the first with levels left. */
export function nextStepIndex(attempts: Attempt[]): number {
  const passed = EAR_STEPS.map((step) => passedLevels(step, attempts));
  const untouched = passed.indexOf(0);
  const unfinished = EAR_STEPS.findIndex((step, i) => (passed[i] ?? 0) < step.levels.length);
  return Math.max(0, untouched === -1 ? unfinished : untouched);
}
