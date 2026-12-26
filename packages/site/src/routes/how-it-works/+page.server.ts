import { readFileSync } from 'node:fs';
import { savedExample } from '#lib/guide/Saved.server.ts';
import type { PageServerLoad } from './$types';

export const load = (async ({ parent }) => {
  const { shop } = await parent();

  return {
    sample: (await savedExample(shop)).example,
    recipe: readFileSync('../engine/sql/seed.sql', 'utf8'),
  };
}) satisfies PageServerLoad;
