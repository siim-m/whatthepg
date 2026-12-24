import * as Schema from 'effect/Schema';

/** One node of a plan, as EXPLAIN (FORMAT JSON) names its fields. */
export interface PlanNode extends Schema.Struct.Type<typeof fields> {
  readonly Plans?: ReadonlyArray<PlanNode>;
}

const fields = {
  'Node Type': Schema.String,
  Operation: Schema.optional(Schema.String),
  'Join Type': Schema.optional(Schema.String),
  Strategy: Schema.optional(Schema.String),
  'Subplan Name': Schema.optional(Schema.String),
  'Relation Name': Schema.optional(Schema.String),
  Alias: Schema.optional(Schema.String),
  'Index Name': Schema.optional(Schema.String),
  'Startup Cost': Schema.Finite,
  'Total Cost': Schema.Finite,
  'Plan Rows': Schema.Finite,
  'Plan Width': Schema.Finite,
  'Actual Rows': Schema.optional(Schema.Finite),
  'Actual Loops': Schema.optional(Schema.Finite),
  'Index Cond': Schema.optional(Schema.String),
  'Recheck Cond': Schema.optional(Schema.String),
  Filter: Schema.optional(Schema.String),
  'Hash Cond': Schema.optional(Schema.String),
  'Merge Cond': Schema.optional(Schema.String),
  'Join Filter': Schema.optional(Schema.String),
  'Rows Removed by Filter': Schema.optional(Schema.Finite),
  'Heap Fetches': Schema.optional(Schema.Finite),
  'Sort Key': Schema.optional(Schema.Array(Schema.String)),
  'Sort Method': Schema.optional(Schema.String),
  'Sort Space Used': Schema.optional(Schema.Finite),
  'Sort Space Type': Schema.optional(Schema.String),
  'Hash Buckets': Schema.optional(Schema.Finite),
  'Hash Batches': Schema.optional(Schema.Finite),
  'Peak Memory Usage': Schema.optional(Schema.Finite),
  'Shared Hit Blocks': Schema.optional(Schema.Finite),
  'Shared Read Blocks': Schema.optional(Schema.Finite),
  'Shared Dirtied Blocks': Schema.optional(Schema.Finite),
  'Temp Read Blocks': Schema.optional(Schema.Finite),
  'Temp Written Blocks': Schema.optional(Schema.Finite),
} as const;

export const PlanNode: Schema.Codec<PlanNode> = Schema.Struct({
  ...fields,
  Plans: Schema.optionalKey(Schema.Array(Schema.suspend((): Schema.Codec<PlanNode> => PlanNode))),
});

const Explained = Schema.fromJsonString(Schema.NonEmptyArray(Schema.Struct({ Plan: PlanNode })));

/** Reads one statement's EXPLAIN output. */
export const parse = (json: string): PlanNode => Schema.decodeSync(Explained)(json)[0].Plan;

/** The node and everything under it, outermost first. */
export const nodes = (plan: PlanNode): ReadonlyArray<PlanNode> => [
  plan,
  ...(plan.Plans ?? []).flatMap(nodes),
];

/** What a node does and to what, such as `Index Scan using orders_pkey on orders`. */
export const title = (node: PlanNode): string => {
  const index = node['Index Name'];
  const relation = node['Relation Name'];

  return [
    node['Node Type'] === 'ModifyTable' ? node.Operation : node['Node Type'],
    ...(index === undefined ? [] : [`using ${index}`]),
    ...(relation === undefined ? [] : [`on ${relation}`]),
  ].join(' ');
};
