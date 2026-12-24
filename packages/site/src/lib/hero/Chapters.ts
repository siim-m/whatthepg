export interface ChapterLink {
  readonly id: string;
  readonly title: string;
}

/** SYNC: each chapter sets its own id and title in src/lib/chapters; Chapters.test.ts compares them. */
export const chaptersOf = (lastSlowLimit: number): ReadonlyArray<ChapterLink> => [
  { id: 'decimal', title: 'One decimal point' },
  { id: 'limit', title: `LIMIT ${lastSlowLimit} is slower than LIMIT ${lastSlowLimit + 1}` },
  { id: 'pages', title: 'Page 2 shows page 1 again' },
  { id: 'sixth', title: 'The sixth time you run it' },
  { id: 'already', title: 'A condition that was already true' },
  { id: 'letters', title: 'One more letter' },
  { id: 'trash', title: 'The SELECT that takes out the trash' },
  { id: 'breeding', title: 'The twelfth table' },
];
