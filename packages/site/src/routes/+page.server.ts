import { storiesData } from '#lib/stories/Stories.server.ts';
import type { PageServerLoad } from './$types';

export const load = (async () => {
  const { cards } = await storiesData();

  return { cards };
}) satisfies PageServerLoad;
