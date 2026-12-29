import { readFileSync } from 'node:fs';
import { reports } from '#lib/data/Reports.server.ts';
import { sampleOf } from '#lib/how-it-works/LimitExample.ts';
import { savedExample } from '#lib/how-it-works/SavedExample.server.ts';
import type { PageServerLoad } from './$types';

export const load = (async () => {
  const shop = sampleOf(reports().summary.limit);

  return {
    shop,
    sample: (await savedExample(shop)).example,
    recipe: readFileSync('../engine/sql/seed.sql', 'utf8'),
  };
}) satisfies PageServerLoad;
