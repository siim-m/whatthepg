import { storiesData } from '#lib/stories/Stories.server.ts';
import type { PageServerLoad } from './$types';

export const load = (async () => {
  const { limit } = await storiesData();

  return { story: limit };
}) satisfies PageServerLoad;
