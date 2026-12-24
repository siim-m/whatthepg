import * as Schema from 'effect/Schema';

/** One node of a plan, as EXPLAIN (FORMAT JSON) names its fields. */
export interface PlanNode extends Schema.Struct.Type<typeof fields> {
  readonly Plans?: ReadonlyArray<PlanNode>;
}

const text = Schema.optional(Schema.String);

const list = Schema.Array(Schema.String);

const texts = Schema.optional(list);

const textLists = Schema.optional(Schema.Array(list));

const number = Schema.optional(Schema.Finite);

const fields = {
  'Node Type': Schema.String,
  Operation: text,
  'Join Type': text,
  Strategy: text,
  'Partial Mode': text,
  Command: text,
  'Scan Direction': text,
  'Subplan Name': text,
  'Relation Name': text,
  'Function Name': text,
  'Table Function Name': text,
  'CTE Name': text,
  Alias: text,
  'Index Name': text,
  Disabled: Schema.optional(Schema.Boolean),
  'Startup Cost': Schema.Finite,
  'Total Cost': Schema.Finite,
  'Plan Rows': Schema.Finite,
  'Plan Width': Schema.Finite,
  'Actual Rows': number,
  'Actual Loops': number,
  Replaces: text,
  'Index Cond': text,
  'Recheck Cond': text,
  'TID Cond': text,
  'Order By': text,
  'Hash Cond': text,
  'Merge Cond': text,
  'Join Filter': text,
  'One-Time Filter': text,
  Filter: text,
  'Group Key': texts,
  'Grouping Sets': Schema.optional(
    Schema.Array(
      Schema.Struct({ 'Sort Key': texts, 'Group Keys': textLists, 'Hash Keys': textLists })
    )
  ),
  'Sort Key': texts,
  'Presorted Key': texts,
  Window: text,
  'Run Condition': text,
  'Cache Key': text,
  'Conflict Resolution': text,
  'Conflict Arbiter Indexes': texts,
  'Conflict Filter': text,
  'Rows Removed by Index Recheck': number,
  'Rows Removed by Join Filter': number,
  'Rows Removed by Filter': number,
  'Heap Fetches': number,
  'Sort Method': text,
  'Sort Space Used': number,
  'Sort Space Type': text,
  'Hash Buckets': number,
  'Hash Batches': number,
  'Peak Memory Usage': number,
  'Shared Hit Blocks': number,
  'Shared Read Blocks': number,
  'Shared Dirtied Blocks': number,
  'Temp Read Blocks': number,
  'Temp Written Blocks': number,
} as const;

export const PlanNode: Schema.Codec<PlanNode> = Schema.Struct({
  ...fields,
  Plans: Schema.optionalKey(Schema.Array(Schema.suspend((): Schema.Codec<PlanNode> => PlanNode))),
});

const Explained = Schema.fromJsonString(Schema.NonEmptyArray(Schema.Struct({ Plan: PlanNode })));

const decodeExplained = Schema.decodeSync(Explained);

/** Reads one statement's EXPLAIN output. */
export const parse = (json: string): PlanNode => decodeExplained(json)[0].Plan;

/** The node and everything under it, outermost first. */
export const nodes = (plan: PlanNode): ReadonlyArray<PlanNode> => [
  plan,
  ...(plan.Plans ?? []).flatMap(nodes),
];

/** Names a join as EXPLAIN's text does, such as `Hash Right Semi Join`; `kind` is its `Join Type`. */
export const joinTitle = (nodeType: string, kind: string): string =>
  kind === 'Inner' ? nodeType : `${nodeType.replace(/ Join$/u, '')} ${kind} Join`;

const aggregates = new Map([
  ['Sorted', 'GroupAggregate'],
  ['Hashed', 'HashAggregate'],
  ['Mixed', 'MixedAggregate'],
]);

/** Names a step that groups rows as EXPLAIN's text does; `strategy` is its `Strategy`. */
export const aggregateTitle = (strategy: string | undefined): string =>
  aggregates.get(strategy ?? '') ?? 'Aggregate';

const whatItDoes = (node: PlanNode): string => {
  const type = node['Node Type'];
  const partialMode = node['Partial Mode'] ?? 'Simple';

  switch (type) {
    case 'ModifyTable':
      return node.Operation ?? type;
    case 'Aggregate':
      return `${partialMode === 'Simple' ? '' : `${partialMode} `}${aggregateTitle(node.Strategy)}`;
    case 'SetOp':
      return `${node.Strategy === 'Hashed' ? 'HashSetOp' : type} ${node.Command ?? ''}`.trim();
    default:
      return joinTitle(type, node['Join Type'] ?? 'Inner');
  }
};

const quoted = (name: string): string =>
  /^[a-z_][\w$]*$/u.test(name) && name === name.toLowerCase()
    ? name
    : `"${name.replaceAll('"', '""')}"`;

/** What a node does and to what, in the words of EXPLAIN, such as `Index Scan using orders_pkey on orders o`. */
export const title = (node: PlanNode): string => {
  const { Alias: alias, 'Index Name': index } = node;

  const target =
    node['Relation Name'] ??
    node['Function Name'] ??
    node['Table Function Name'] ??
    node['CTE Name'];

  return [
    whatItDoes(node),
    ...(node['Scan Direction'] === 'Backward' ? ['Backward'] : []),
    ...(index === undefined ? [] : [alias === undefined ? 'on' : 'using', quoted(index)]),
    ...(alias === undefined ? [] : ['on']),
    ...(target === undefined ? [] : [quoted(target)]),
    ...(alias === undefined || alias === target ? [] : [quoted(alias)]),
  ].join(' ');
};

export interface Detail {
  /** Such as `Index Cond` or `Sort Key`. */
  readonly label: string;
  readonly text: string;
}

const conditions = [
  'Replaces',
  'Index Cond',
  'Recheck Cond',
  'TID Cond',
  'Order By',
  'Hash Cond',
  'Merge Cond',
  'Join Filter',
  'One-Time Filter',
  'Sort Key',
  'Presorted Key',
  'Group Key',
  'Window',
  'Run Condition',
  'Filter',
  'Cache Key',
  'Conflict Resolution',
  'Conflict Arbiter Indexes',
  'Conflict Filter',
] as const;

const removals = [
  'Rows Removed by Index Recheck',
  'Rows Removed by Join Filter',
  'Rows Removed by Filter',
] as const;

const groupingSets = (node: PlanNode): ReadonlyArray<Detail> =>
  (node['Grouping Sets'] ?? []).flatMap((set) => [
    ...(set['Sort Key'] === undefined
      ? []
      : [{ label: 'Sort Key', text: set['Sort Key'].join(', ') }]),
    ...(['Hash Key', 'Group Key'] as const).flatMap((label) =>
      (set[`${label}s`] ?? []).map((keys) => ({ label, text: keys.join(', ') || '()' }))
    ),
  ]);

/** The conditions, keys and counts that EXPLAIN lists under a node, with its labels. */
export const details = (node: PlanNode): ReadonlyArray<Detail> => [
  ...(node.Disabled === true ? [{ label: 'Disabled', text: 'true' }] : []),
  ...conditions.flatMap((label) => {
    const value = node[label];

    return value === undefined ? [] : [{ label, text: [value].flat().join(', ') }];
  }),
  ...groupingSets(node),
  ...removals.flatMap((label) => {
    const count = node[label] ?? 0;

    return count === 0 ? [] : [{ label, text: String(count) }];
  }),
  ...(node['Heap Fetches'] === undefined
    ? []
    : [{ label: 'Heap Fetches', text: String(node['Heap Fetches']) }]),
  ...(node['Sort Method'] === undefined
    ? []
    : [
        {
          label: 'Sort Method',
          text: `${node['Sort Method']}  ${node['Sort Space Type']}: ${node['Sort Space Used']}kB`,
        },
      ]),
];

/** Whether the node ran at all: EXPLAIN alone runs nothing, and a branch can turn out not to be needed. */
export const hasRun = (node: PlanNode): boolean => (node['Actual Loops'] ?? 0) > 0;
