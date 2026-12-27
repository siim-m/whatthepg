import { storiesData } from '#lib/guide/Stories.server.ts';
import type { PageServerLoad } from './$types';

export const load = (async () => {
  const { sixth } = await storiesData();

  return { story: sixth };
}) satisfies PageServerLoad;
