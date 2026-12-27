import type * as Atlas from '@whatthepg/trace/Atlas';
import * as Explain from '@whatthepg/trace/Explain';
import type { Call } from '#lib/journey/Call.ts';
import type { Run } from '#lib/run/Run.ts';

export interface Position {
  readonly event: number;
  readonly low: number;
  readonly high: number;
  readonly mid: number;
}

/** Bounds recorded at each assignment to mid. Postgres keeps the upper bound exclusive. */
export const searchPositions = (atlas: Atlas.Atlas, run: Run, call: Call): readonly Position[] => {
  if (call.source.detail.name !== '_bt_binsrch') return [];
  const names = new Map(call.source.detail.values.map((v) => [v.site, v.name]));
  const positions = [];
  let low: number | undefined;
  let high: number | undefined;

  for (const { event, site } of Explain.ownEvents(atlas, run.trace, call.frame)) {
    const value = Explain.valueAt(atlas, run.trace, event);

    if (value?._tag !== 'Integer') continue;
    const name = names.get(site);

    if (name === 'low') low = value.value;

    if (name === 'high') high = value.value;

    if (name === 'mid' && low !== undefined && high !== undefined && high > low)
      positions.push({ mid: value.value, low, high, event });
  }

  return positions;
};
