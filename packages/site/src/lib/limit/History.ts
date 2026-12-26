import type { Atlas } from '@wyq/trace/Atlas';
import { workOf, type Result } from '#lib/debugger/Execution.ts';
import type { Side } from '#lib/debugger/Experiments.ts';
import { decode, encode } from '#lib/run/Recording.ts';
import { make } from '#lib/run/Run.ts';
import { ms, queryLimit, timeDifference } from './Model.ts';

type Snapshot = Omit<Result, 'run' | 'side'>;

export interface RecordOfRun extends Snapshot {
  readonly id: number;
  readonly live: boolean;
  readonly title: string;
  readonly work: ReturnType<typeof workOf>;
  readonly recordedTime: number;
  readonly payload: Uint8Array<ArrayBuffer> | undefined;
}

const byteBudget = 48 * 1024 * 1024;

export const remember = (result: Result, id: number, custom: boolean): RecordOfRun => {
  const { run, side: _side, ...snapshot } = result;
  const limit = custom ? undefined : queryLimit(result.sql);

  return {
    ...snapshot,
    id,
    live: run.isLive,
    title: limit ? 'LIMIT ' + limit : 'Run ' + id,
    work: workOf(run),
    recordedTime: run.milliseconds,
    payload: encode([run.parts]).slice(),
  };
};

export const openRun = (atlas: Atlas, record: RecordOfRun, side: Side): Result | undefined => {
  const parts = record.payload && decode(record.payload)[0];

  if (!parts) return undefined;

  const restored = {
    sql: record.sql,
    statements: record.statements,
    number: record.number,
    side,
    run: make(atlas, { ...parts, isLive: record.live }),
  };

  return record.timing ? { ...restored, timing: record.timing } : restored;
};

/** Preserve SQL and measurements when the in-memory recording budget fills up. */
export const budget = (
  entries: readonly RecordOfRun[],
  pinned: number | undefined,
  bytes = byteBudget
) => {
  const keep = entries.filter((e, i) => e.id === pinned || i === 0);
  let remaining = bytes - keep.reduce((n, e) => n + (e.payload?.byteLength ?? 0), 0);

  return entries.map((entry, i) => {
    if (!entry.payload || entry.id === pinned || i === 0) return entry;

    if (entry.payload.byteLength > remaining) return { ...entry, payload: undefined };
    remaining -= entry.payload.byteLength;

    return entry;
  });
};

export const localTime = (item: RecordOfRun) =>
  item.live ? (item.timing?.ms ?? item.recordedTime) : undefined;

export const elapsed = (item: RecordOfRun) => {
  const time = localTime(item);

  return time === undefined ? 'Saved' : ms(time);
};

export const timingBetween = (base: RecordOfRun, choice: RecordOfRun) => {
  const a = localTime(base);
  const b = localTime(choice);

  if (a === undefined || b === undefined || base.timing?.samples !== choice.timing?.samples)
    return undefined;

  return timeDifference(a, b);
};
