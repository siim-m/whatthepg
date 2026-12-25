import * as Plan from '@wyq/trace/Plan';
import type { PathOffer } from '@wyq/trace/Probe';

const joins = new Map([
  ['JOIN_INNER', 'Inner'],
  ['JOIN_LEFT', 'Left'],
  ['JOIN_FULL', 'Full'],
  ['JOIN_RIGHT', 'Right'],
  ['JOIN_SEMI', 'Semi'],
  ['JOIN_ANTI', 'Anti'],
  ['JOIN_RIGHT_SEMI', 'Right Semi'],
  ['JOIN_RIGHT_ANTI', 'Right Anti'],
]);

const strategies = new Map([
  ['AGG_SORTED', 'Sorted'],
  ['AGG_HASHED', 'Hashed'],
  ['AGG_MIXED', 'Mixed'],
]);

// SYNC: ExplainNode() in Postgres' explain.c gives these names; all others are the tag taken apart into words.
const names = new Map([
  ['T_NestLoop', 'Nested Loop'],
  ['T_Material', 'Materialize'],
  ['T_CteScan', 'CTE Scan'],
  ['T_WorkTableScan', 'WorkTable Scan'],
  ['T_TableFuncScan', 'Table Function Scan'],
  ['T_BitmapAnd', 'BitmapAnd'],
  ['T_BitmapOr', 'BitmapOr'],
  ['T_WindowAgg', 'WindowAgg'],
  ['T_ProjectSet', 'ProjectSet'],
  ['T_LockRows', 'LockRows'],
  ['T_SetOp', 'SetOp'],
]);

const targets = new Map([
  ['*RESULT*', 'a single row'],
  ['UPPERREL_SETOP', 'combined rows'],
  ['UPPERREL_PARTIAL_GROUP_AGG', 'partial groups'],
  ['UPPERREL_GROUP_AGG', 'groups'],
  ['UPPERREL_WINDOW', 'window'],
  ['UPPERREL_PARTIAL_DISTINCT', 'partial distinct'],
  ['UPPERREL_DISTINCT', 'distinct rows'],
  ['UPPERREL_ORDERED', 'sorted rows'],
  ['UPPERREL_FINAL', 'result'],
]);

/** Names a path after the plan node it becomes, as EXPLAIN would. */
export const titleOf = ({ node, tag, join, strategy, total }: PathOffer): string => {
  if (tag === 'T_ProjectionPath') return 'Projection';

  // SYNC: create_append_plan() in Postgres' createplan.c makes a Result of an Append without children, the only one that costs nothing.
  if (node === 'T_Append' && total === 0) return 'Result';

  if (node === 'T_Agg') return Plan.aggregateTitle(strategies.get(strategy ?? ''));

  const name = names.get(node) ?? node.replace(/^T_/u, '').replaceAll(/(?<=[a-z])(?=[A-Z])/gu, ' ');

  return Plan.joinTitle(name, joins.get(join ?? '') ?? 'Inner');
};

/** What a path makes rows for: tables by their names in the query, or a later step in words. */
export const targetOf = ({ target, isGrouped }: PathOffer): string =>
  `${targets.get(target) ?? target}${isGrouped ? ' (grouped)' : ''}`;
