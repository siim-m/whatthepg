import * as Schema from 'effect/Schema';
import type { RawProbe, Trace } from './Trace.ts';

/** SYNC: packages/engine/c/probes.c reports these kinds. */
const kind = { plannerRel: 1, path: 2, pathsKept: 3, cheapest: 4 } as const;

const PlannerRel = Schema.Struct({
  rel: Schema.Finite,
  relids: Schema.Array(Schema.Finite),
  alias: Schema.optional(Schema.String),
  upper: Schema.optional(Schema.Finite),
  rows: Schema.optional(Schema.Finite),
  pages: Schema.optional(Schema.Finite),
  tuples: Schema.optional(Schema.Finite),
});

const PathRow = Schema.Struct({
  rel: Schema.Finite,
  path: Schema.Finite,
  tag: Schema.Finite,
  plan: Schema.Finite,
  relids: Schema.Array(Schema.Finite),
  kind: Schema.Finite,
  disabled: Schema.Finite,
  startup: Schema.Finite,
  total: Schema.Finite,
  rows: Schema.Finite,
  sorted: Schema.Finite,
  needs: Schema.optional(Schema.Array(Schema.Finite)),
  index: Schema.optional(Schema.String),
  join: Schema.optional(Schema.Finite),
  strategy: Schema.optional(Schema.Finite),
});

const PathsKept = Schema.Struct({
  rel: Schema.Finite,
  path: Schema.Finite,
  kept: Schema.Array(Schema.Finite),
});

const Cheapest = Schema.Struct({
  rel: Schema.Finite,
  total: Schema.Finite,
  startup: Schema.Finite,
  rows: Schema.Finite,
});

/** A way to get rows that the planner costed. */
export interface PathOffer {
  readonly at: number;
  /** What the path produces rows for, such as `orders` or `orders, users`. */
  readonly target: string;
  readonly rel: number;
  /** The plan node this path becomes, such as `T_IndexScan`. */
  readonly node: string;
  readonly index: string | undefined;
  /** For joins, the `JoinType`, such as `JOIN_ANTI`. */
  readonly join: string | undefined;
  /** For grouping, the `AggStrategy`, such as `AGG_HASHED`. */
  readonly strategy: string | undefined;
  readonly disabled: number;
  readonly startup: number;
  readonly total: number;
  readonly rows: number;
  readonly isSorted: boolean;
  readonly isParameterized: boolean;
  /** What became of it: beaten on arrival, or pushed out by the offer with that number. */
  readonly rejected: boolean;
  readonly replacedBy: number | undefined;
  readonly isCheapest: boolean;
}

const decoder = new TextDecoder();

const textOf = (words: Uint32Array): string => {
  const bytes = new Uint8Array(words.length * 4);

  bytes.set(new Uint8Array(words.buffer, words.byteOffset, words.length * 4));
  const end = bytes.indexOf(0);

  return decoder.decode(bytes.subarray(0, end === -1 ? bytes.length : end));
};

const decode = <S extends Schema.Top & { readonly DecodingServices: never }>(
  schema: S,
  probe: RawProbe
): S['Type'] => Schema.decodeSync(Schema.fromJsonString(schema))(textOf(probe.words));

/** The paths that the planner weighed first, in order, with what became of each. */
export const paths = (
  trace: Trace,
  enums: Readonly<Record<string, Readonly<Record<string, string>>>>
): ReadonlyArray<PathOffer> => {
  const labelIn = (name: string, value: number | undefined): string | undefined =>
    value === undefined ? undefined : enums[name]?.[value];

  const offers: Array<{
    -readonly [Key in keyof PathOffer]: PathOffer[Key];
  }> = [];

  const aliases = new Map<number, string>();
  const labels = new Map<number, string>();
  // WARNING: Postgres frees a beaten path and reuses its address, so an address names its latest offer.
  const offerAt = new Map<number, number>();
  const previouslyKept = new Map<number, ReadonlySet<number>>();

  const labelOf = (rel: number, relids: ReadonlyArray<number>): string =>
    // WARNING: a join has a number of its own here, but no name.
    labels.get(rel) ?? relids.flatMap((id) => aliases.get(id) ?? []).join(', ');

  for (const probe of trace.probes) {
    switch (probe.kind) {
      case kind.plannerRel: {
        const rel = decode(PlannerRel, probe);

        if (rel.alias !== undefined) aliases.set(rel.relids[0] ?? 0, rel.alias);

        labels.set(
          rel.rel,
          rel.upper === undefined
            ? (rel.alias ?? '')
            : (labelIn('UpperRelationKind', rel.upper) ?? `step ${rel.upper}`)
        );
        break;
      }

      case kind.path: {
        const path = decode(PathRow, probe);

        offerAt.set(path.path, offers.length);
        offers.push({
          at: probe.at,
          target: labelOf(path.rel, path.relids),
          rel: path.rel,
          node: labelIn('NodeTag', path.plan) ?? `node ${path.plan}`,
          index: path.index,
          join: labelIn('JoinType', path.join),
          strategy: labelIn('AggStrategy', path.strategy),
          disabled: path.disabled,
          startup: path.startup,
          total: path.total,
          rows: path.rows,
          isSorted: path.sorted > 0,
          isParameterized: path.needs !== undefined,
          rejected: false,
          replacedBy: undefined,
          isCheapest: false,
        });
        break;
      }

      case kind.pathsKept: {
        const result = decode(PathsKept, probe);
        const newest = offerAt.get(result.path);

        const kept = new Set(
          result.kept.flatMap((address) => {
            const offer = offerAt.get(address);

            return offer === undefined ? [] : [offer];
          })
        );

        const offered = newest === undefined ? undefined : offers[newest];

        if (newest !== undefined && offered !== undefined) {
          offered.rejected = !result.kept.includes(result.path);

          for (const earlier of previouslyKept.get(result.rel) ?? []) {
            const loser = offers[earlier];

            if (!kept.has(earlier) && loser !== undefined) loser.replacedBy = newest;
          }

          if (offered.rejected) offerAt.delete(result.path);
        }

        previouslyKept.set(result.rel, kept);
        break;
      }

      case kind.cheapest: {
        const winner = offers[offerAt.get(decode(Cheapest, probe).total) ?? -1];

        if (winner !== undefined) winner.isCheapest = true;

        break;
      }

      default:
        break;
    }
  }

  return offers;
};
