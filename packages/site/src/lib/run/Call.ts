import type * as Atlas from '@whatthepg/trace/Atlas';
import * as Coverage from '@whatthepg/trace/Coverage';
import * as Explain from '@whatthepg/trace/Explain';
import type * as Trace from '@whatthepg/trace/Trace';
import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
import * as Values from './Values.ts';

interface Step {
  readonly event: number;
  readonly line: number;
}

/** Everything one call did itself, leaving out the calls it made. */
export interface Call {
  readonly frame: number;
  readonly source: FunctionSource;
  readonly hits: Coverage.RegionHits;
  readonly notes: ReadonlyArray<Values.Note>;
  /** The line that each of its events is about, in order. */
  readonly steps: ReadonlyArray<Step>;
  readonly end: number;
  readonly returned: string | undefined;
}

const linesOfSites = ({
  line,
  regions,
  values,
  comparisons,
}: Atlas.FunctionDetail): ReadonlyMap<number, number> => {
  const lines = new Map<number, number>();

  for (const [, startLine, , , , count] of regions) {
    const [site] = count;

    if (count.length === 1 && site !== undefined && !lines.has(site)) lines.set(site, startLine);
  }

  for (const place of [...values, ...comparisons]) lines.set(place.site, place.line);

  return lines.set(0, line);
};

const returnStatement = /^\s*(?:return|PG_RETURN_\w+)\b/u;

const lineItReturnedAt = (
  { detail, lines }: FunctionSource,
  hits: Coverage.RegionHits
): number | undefined => {
  const lineHits = Coverage.lineHits(detail, hits);

  const returns = [...lineHits.keys()].filter((line) =>
    returnStatement.test(lines[line - 1] ?? '')
  );

  const ran = returns.filter((line) => (lineHits.get(line) ?? 0) > 0);

  return ran.length > 1 ? undefined : (ran[0] ?? detail.end);
};

export const read = (
  atlas: Atlas.Atlas,
  trace: Trace.Trace,
  source: FunctionSource,
  frame: number
): Call => {
  const lines = linesOfSites(source.detail);
  const hits = Explain.frameHits(atlas, trace, frame);
  const end = trace.frames.end[frame] ?? 0;

  return {
    frame,
    source,
    hits,
    notes: Values.notesOf(atlas, trace, source, frame),
    steps: [...Explain.ownEvents(atlas, trace, frame)].flatMap(({ event, site }) => {
      const line = event === end ? lineItReturnedAt(source, hits) : lines.get(site);

      return line === undefined ? [] : [{ event, line }];
    }),
    end,
    returned: Values.returnNote(atlas, trace, source, frame),
  };
};

export interface Moment {
  readonly line: number;
  /** The latest that was seen of each variable and comparison by then, by line. */
  readonly values: ReadonlyMap<number, string>;
}

// WARNING: `Map.groupBy` does the same, but iPhones that stop at iOS 16 don't have it.
const byLine = <A extends { readonly line: number }>(
  notes: Iterable<A>
): ReadonlyMap<number, ReadonlyArray<A>> => {
  const groups = new Map<number, Array<A>>();

  for (const note of notes) {
    const known = groups.get(note.line);

    if (known === undefined) groups.set(note.line, [note]);
    else known.push(note);
  }

  return groups;
};

/** Where the call was at an event, and what it had seen by then. */
export const momentAt = (call: Call, event: number): Moment => {
  const line = call.steps.findLast((step) => step.event <= event)?.line ?? call.source.detail.line;
  const latest = new Map<string, { readonly line: number; readonly text: string }>();

  const say = (subject: string, note: { readonly line: number; readonly text: string }): void => {
    latest.delete(subject);
    latest.set(subject, note);
  };

  for (const note of call.notes) {
    if (note.event > event) break;

    say(`${note.line} ${note.subject}`, note);
  }

  if (event >= call.end && call.returned !== undefined) {
    say('returns', { line, text: call.returned });
  }

  return {
    line,
    values: new Map(
      [...byLine(latest.values())].map(([at, notes]) => [
        at,
        notes.map(({ text }) => text).join(', '),
      ])
    ),
  };
};
