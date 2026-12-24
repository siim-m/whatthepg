import type { Handle } from '@sveltejs/kit/hooks';

/** SYNC: @fontsource-variable names its files so. The title and the query box are set in these two. */
const firstFonts = /overpass(?:-mono)?-latin-wght-normal/u;

export const handle: Handle = ({ event, resolve }) =>
  resolve(event, {
    preload: ({ type, path }) =>
      type === 'js' || type === 'css' || (type === 'font' && firstFonts.test(path)),
  });
