import { goto } from '$app/navigation';
import * as Shared from './Shared.ts';
import type { Queries } from './Trial.ts';

/** Whether the address is that of a pair of queries. */
export const holdsQueries = (): boolean => Shared.isShared(location.hash);

let known = '';

/** The queries in the address, or undefined if there are none or the playground already had them. */
export const readNew = (): Queries | 'Damaged' | undefined => {
  const { hash } = location;

  // WARNING: a reader who comes back to this address may have changed the queries since.
  if (hash === known) return undefined;

  const found = Shared.fromHash(hash);

  if (found !== undefined) known = hash;

  return found;
};

export const write = async (queries: Queries): Promise<void> => {
  known = Shared.toHash(queries);
  await goto(known, { shallow: true, replace: true });
};
