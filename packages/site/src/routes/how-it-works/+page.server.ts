import { readFileSync } from 'node:fs';
import { reports } from '#lib/data/Reports.server.ts';
import { savedExample } from '#lib/guide/Saved.server.ts';
import { sampleOf } from '#lib/limit/Model.ts';
import type { PageServerLoad } from './$types';

export const load = (async () => {
  const shop = sampleOf(reports().summary.limit);

  return {
    shop,
    sample: (await savedExample(shop)).example,
    recipe: readFileSync('../engine/sql/seed.sql', 'utf8'),
  };
}) satisfies PageServerLoad;
