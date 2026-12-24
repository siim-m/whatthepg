import { goto } from '$app/navigation';
import * as Shared from './Shared.ts';
import type { Queries } from './Trial.ts';

/** Whether the address is that of a pair of queries. */
export const holdsQueries = (): boolean => Shared.isShared(location.hash);

export const write = (queries: Queries): Promise<void> =>
  goto(Shared.toHash(queries), { shallow: true, replace: true });
