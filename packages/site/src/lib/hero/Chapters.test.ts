import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { chaptersOf } from './Chapters.ts';

const folder = new URL('../chapters/', import.meta.url);

const headingIn = (file: string): readonly [id: string, title: string] | undefined => {
  const heading = /id="(?<id>\w+)"\s+title="(?<title>[^"]+)"/u.exec(
    readFileSync(new URL(file, folder), 'utf8')
  )?.groups;

  return heading === undefined ? undefined : [heading['id'] ?? '', heading['title'] ?? ''];
};

it('the sign names every chapter as the chapter names itself', () => {
  const lastSlow = 55;

  const links = chaptersOf(lastSlow).map(({ id, title }) => [id, title]);

  const headings = readdirSync(folder)
    .filter((file) => file.endsWith('Chapter.svelte'))
    .map(headingIn)
    .map((heading) =>
      heading === undefined
        ? undefined
        : [
            heading[0],
            heading[1]
              .replaceAll('{lastSlow}', String(lastSlow))
              .replaceAll('{lastSlow + 1}', String(lastSlow + 1)),
          ]
    );

  expect(new Set(headings)).toEqual(new Set(links));
});
