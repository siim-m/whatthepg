import { savedExample } from '#lib/guide/Saved.server.ts';
import type { PageServerLoad } from './$types';

export const load = (async ({ parent }) => {
  const { shop } = await parent();
  const { previews } = await savedExample(shop);

  return { previews };
}) satisfies PageServerLoad;
