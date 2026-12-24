import * as Schema from 'effect/Schema';
import * as Atlas from './Atlas.ts';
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
  /** Whether those rows are grouped already, before the rest is joined to them. */
  readonly isGrouped: boolean;
  readonly rel: number;
  /** The plan node this path becomes, such as `T_IndexScan`. */
  readonly node: string;
  /** The path's own type, such as `T_ProjectionPath`. */
  readonly tag: string;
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
  /** The tables that a parameterized path takes values from, to be run again for each of their rows. */
  readonly needs: ReadonlyArray<string>;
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

type Offer = { -readonly [Key in keyof PathOffer]: PathOffer[Key] };

// WARNING: subqueries are planned inside others, so what belongs together shares its call of query_planner().
interface Setting {
  readonly scope: number;
  readonly isGrouped: boolean;
}

// SYNC: Postgres makes the paths of eager aggregation in these functions of allpaths.c and joinrels.c.
const groupingFunctions = new Set(['generate_grouped_paths', 'make_grouped_join_rel']);

const makeSettings = (atlas: Atlas.Atlas, { frames }: Trace): ((frame: number) => Setting) => {
  const known = new Map<number, Setting>();

  const settingOf = (frame: number): Setting => {
    if (frame === -1) return { scope: -1, isGrouped: false };

    const name = Atlas.nameOf(atlas, frames.functionIndex[frame] ?? 0);

    if (name === 'query_planner') return { scope: frame, isGrouped: false };

    const outer = known.get(frame) ?? settingOf(frames.parent[frame] ?? -1);
    const setting = { ...outer, isGrouped: outer.isGrouped || groupingFunctions.has(name) };

    known.set(frame, setting);

    return setting;
  };

  return settingOf;
};

/** The paths that the planner weighed first, in order, with what became of each. */
export const paths = (atlas: Atlas.Atlas, trace: Trace): ReadonlyArray<PathOffer> => {
  const labelIn = (name: string, value: number | undefined): string | undefined =>
    value === undefined ? undefined : atlas.index.enums[name]?.[value];

  const offers: Array<Offer> = [];
  const settingOf = makeSettings(atlas, trace);
  // WARNING: a subquery numbers its tables from 1 again, so a number means nothing without its scope.
  const aliases = new Map<string, string>();
  const labels = new Map<number, string>();
  // WARNING: Postgres frees a beaten path and reuses its address, so an address names its latest offer.
  const offerAt = new Map<number, number>();
  const previouslyKept = new Map<number, ReadonlyMap<number, number>>();

  // WARNING: a join has a number of its own among the tables, but no name.
  const namesOf = (scope: number, relids: ReadonlyArray<number>): ReadonlyArray<string> =>
    relids.flatMap((id) => aliases.get(`${scope}:${id}`) ?? []);

  const forget = (address: number, index: number): void => {
    if (offerAt.get(address) === index) offerAt.delete(address);
  };

  const meetRel = (probe: RawProbe): void => {
    const rel = decode(PlannerRel, probe);

    if (rel.upper !== undefined) {
      labels.set(rel.rel, labelIn('UpperRelationKind', rel.upper) ?? `step ${rel.upper}`);

      return;
    }

    const alias = rel.alias ?? '';

    labels.set(rel.rel, alias);
    aliases.set(`${settingOf(probe.frame).scope}:${rel.relids[0] ?? 0}`, alias);
  };

  const meetPath = (probe: RawProbe): void => {
    const path = decode(PathRow, probe);
    const { scope, isGrouped } = settingOf(probe.frame);

    offerAt.set(path.path, offers.length);
    offers.push({
      at: probe.at,
      target: labels.get(path.rel) ?? namesOf(scope, path.relids).join(', '),
      isGrouped,
      rel: path.rel,
      node: labelIn('NodeTag', path.plan) ?? `node ${path.plan}`,
      tag: labelIn('NodeTag', path.tag) ?? `path ${path.tag}`,
      index: path.index,
      join: labelIn('JoinType', path.join),
      strategy: labelIn('AggStrategy', path.strategy),
      disabled: path.disabled,
      startup: path.startup,
      total: path.total,
      rows: path.rows,
      isSorted: path.sorted > 0,
      isParameterized: path.needs !== undefined,
      needs: namesOf(scope, path.needs ?? []),
      rejected: false,
      replacedBy: undefined,
      isCheapest: false,
    });
  };

  const settle = (probe: RawProbe): void => {
    const result = decode(PathsKept, probe);
    const newest = offerAt.get(result.path);

    const kept = new Map(
      result.kept.flatMap((address) => {
        const index = offerAt.get(address);

        return index === undefined ? [] : [[address, index] as const];
      })
    );

    const offered = newest === undefined ? undefined : offers[newest];

    if (newest !== undefined && offered !== undefined) {
      offered.rejected = !result.kept.includes(result.path);

      for (const [address, index] of previouslyKept.get(result.rel) ?? []) {
        const earlier = offers[index];

        // WARNING: what a genetic search tried is freed too, so another join can come to have this address.
        if (earlier === undefined || earlier.target !== offered.target) continue;

        if (kept.get(address) !== index) {
          earlier.replacedBy = newest;
          forget(address, index);
        }
      }

      if (offered.rejected) forget(result.path, newest);
    }

    previouslyKept.set(result.rel, kept);
  };

  const crown = (probe: RawProbe): void => {
    const { rel, total } = decode(Cheapest, probe);
    const winner = offers[offerAt.get(total) ?? -1];

    if (winner?.rel === rel) winner.isCheapest = true;
  };

  for (const probe of trace.probes) {
    if (probe.kind === kind.plannerRel) meetRel(probe);
    else if (probe.kind === kind.path) meetPath(probe);
    else if (probe.kind === kind.pathsKept) settle(probe);
    else if (probe.kind === kind.cheapest) crown(probe);
  }

  return offers;
};
