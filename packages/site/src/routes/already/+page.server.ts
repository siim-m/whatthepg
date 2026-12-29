import { storiesData } from '#lib/stories/Stories.server.ts';
import type { PageServerLoad } from './$types';

export const load = (async () => {
  const { already } = await storiesData();

  return { story: already };
}) satisfies PageServerLoad;
