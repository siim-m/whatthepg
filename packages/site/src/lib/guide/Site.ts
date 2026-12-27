export const brand = 'What the PG?';

export const tagline =
  'Real Postgres compiled to WebAssembly. Run a query and trace it to the C line that decided its plan.';

export const pages = [
  '',
  'sixth',
  'limit',
  'pagination',
  'already',
  'trace',
  'how-it-works',
] as const;

export type Page = (typeof pages)[number];

export interface StoryNav {
  readonly slug: 'sixth' | 'limit' | 'pagination' | 'already';
  readonly preset: 'sixth' | 'limit' | 'pages' | 'already';
  readonly short: string;
  readonly title: string;
}

export const storyNav: readonly StoryNav[] = [
  {
    slug: 'sixth',
    preset: 'sixth',
    short: 'The 6th run',
    title: 'Why does the exact same query slow down on the 6th run?',
  },
  {
    slug: 'limit',
    preset: 'limit',
    short: 'LIMIT 33 vs 34',
    title: 'Can asking for one more row make a query faster?',
  },
  {
    slug: 'pagination',
    preset: 'pages',
    short: 'Page 1 vs Page 2',
    title: 'Why does the same person appear on two pages?',
  },
  {
    slug: 'already',
    preset: 'already',
    short: 'Already true',
    title: 'Why does adding a true condition make a query 50× slower?',
  },
];
