import type { Fork, Preset } from '#lib/playground/Presets.ts';
import { presets } from '#lib/playground/Presets.ts';
import type { Queries } from '#lib/playground/Trial.ts';
import type { Story } from './Stories.ts';

/** Two scripts to put on the workbench, with what there is to know about them. */
export interface Case extends Queries {
  readonly name: string;
  readonly intro: string;
  readonly fork: Fork;
  /** The longer account, for those that have one. */
  readonly story?: Story;
}

/** SYNC: these need tables, changes or measurements that two scripts alone don't have. */
const needSetup = new Set(['letters', 'trash', 'breeding']);

const ofStory = (story: Story): Case => ({
  name: story.title,
  intro: story.setting,
  a: story.sql[0],
  b: story.sql[1],
  fork: story.line,
  story,
});

const ofPreset = ({ name, story, a, b, fork }: Preset): Case => ({
  name,
  intro: story,
  a,
  b,
  fork,
});

export const casesOf = (
  stories: readonly [Story, ...ReadonlyArray<Story>]
): readonly [Case, ...ReadonlyArray<Case>] => [
  ofStory(stories[0]),
  ...stories
    .slice(1)
    .filter(({ id }) => !needSetup.has(id))
    .map(ofStory),
  ...presets.map(ofPreset),
];

export interface Piece {
  readonly text: string;
  readonly isDifferent: boolean;
}

const wordsOf = (sql: string): ReadonlyArray<string> => sql.match(/\s+|\w[\w.]*|[^\s\w]/gu) ?? [];

/** Marks what one script has that the other doesn't, between what they start and end with alike. */
export const difference = (sql: string, other: string): ReadonlyArray<Piece> => {
  const [words, others] = [wordsOf(sql), wordsOf(other)];
  const shorter = Math.min(words.length, others.length);
  let start = 0;
  let end = 0;

  while (start < shorter && words[start] === others[start]) start += 1;

  while (end < shorter - start && words.at(-1 - end) === others.at(-1 - end)) end += 1;

  return [
    { text: words.slice(0, start).join(''), isDifferent: false },
    { text: words.slice(start, words.length - end).join(''), isDifferent: true },
    { text: words.slice(words.length - end).join(''), isDifferent: false },
  ].filter(({ text }) => text !== '');
};

const longestName = 24;

/** What sets one script apart in a word or two, or nothing if it takes more. */
export const nameOf = (sql: string, other: string): string | undefined => {
  const pieces = difference(sql, other);
  const at = pieces.findIndex(({ isDifferent }) => isDifferent);
  const text = pieces[at]?.text.trim() ?? '';
  const [keyword = ''] = /[A-Z]+ $/u.exec(pieces[at - 1]?.text ?? '') ?? [];

  return /^\w/u.test(text) && text.length <= longestName ? `${keyword}${text}` : undefined;
};
