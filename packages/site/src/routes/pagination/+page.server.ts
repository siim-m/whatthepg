import { storiesData } from '#lib/stories/Stories.server.ts';
import type { PageServerLoad } from './$types';

export const load = (async () => {
  const { pagination } = await storiesData();

  return { story: pagination };
}) satisfies PageServerLoad;
