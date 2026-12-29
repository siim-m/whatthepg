import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import * as Atlas from '@whatthepg/trace/Atlas';
import * as Explain from '@whatthepg/trace/Explain';
import * as Fork from '@whatthepg/trace/Fork';
import * as Plan from '@whatthepg/trace/Plan';
import * as Probe from '@whatthepg/trace/Probe';
import * as Trace from '@whatthepg/trace/Trace';
import * as Wire from '@whatthepg/trace/Wire';
import { Argument, Command, Flag } from 'effect/cli';
import * as Console from 'effect/Console';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Schema from 'effect/Schema';
import * as NodeServer from './runtime/NodeServer.ts';
import type { Postgres } from './runtime/Postgres.ts';

const { atlas, detailOf, sourceOf } = NodeServer.openAtlas();

const encodeRows = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

const run = Effect.fnUntraced(function* (postgres: Postgres, sql: string, recorded: boolean) {
  const result = postgres.run(sql, { recorded });
  const reply = Wire.read(result.reply);

  if (reply.error !== undefined) {
    yield* Console.log(`! ${reply.error.message} (${sql.slice(0, 80)})`);
  }

  return { result, reply };
});

const describePlan = (node: Plan.PlanNode, depth = 0): string =>
  [
    `${'  '.repeat(depth)}${Plan.title(node)} cost=${node['Startup Cost']}..${node['Total Cost']} rows=${node['Plan Rows']} actual=${node['Actual Rows']}x${node['Actual Loops']}` +
      ` hit=${node['Shared Hit Blocks']} read=${node['Shared Read Blocks']} dirtied=${node['Shared Dirtied Blocks']} temp=${node['Temp Written Blocks']}` +
      ` ${node['Index Cond'] ?? node.Filter ?? node['Hash Cond'] ?? node['Sort Method'] ?? ''}` +
      ` ${node['Sort Space Type'] ?? ''} ${node['Sort Space Used'] ?? ''} ${node['Heap Fetches'] === undefined ? '' : `heap fetches ${node['Heap Fetches']}`}`,
    ...(node.Plans ?? []).map((child) => describePlan(child, depth + 1)),
  ].join('\n');

const show = (value: Explain.Value | undefined): string =>
  value === undefined
    ? '?'
    : value._tag === 'Pointer'
      ? `0x${value.value.toString(16)}`
      : String(value.value);

interface RunOptions {
  readonly in: ReadonlyArray<string>;
  readonly paths: boolean;
  readonly warm: number;
}

const showRun = Effect.fnUntraced(function* (postgres: Postgres, sql: string, options: RunOptions) {
  for (let count = 0; count < options.warm; count += 1) yield* run(postgres, sql, false);

  const { result, reply } = yield* run(postgres, sql, true);
  const trace = Trace.decode(atlas, result.words, result.counts);
  const totals = Trace.totals(atlas, trace);

  yield* Console.log(`\n=== ${sql}`);
  yield* Console.log(
    `${result.milliseconds.toFixed(1)} ms, ${trace.eventCount} events, ${totals.calls} calls of ${totals.functions} functions in ${totals.files} files, ${reply.results.at(-1)?.tag}`
  );
  yield* Console.log(yield* encodeRows(reply.results.at(-1)?.rows.slice(0, 4) ?? []));

  for (const plan of result.plans) yield* Console.log(describePlan(Plan.parse(plan)));

  if (options.paths) {
    for (const [index, path] of Probe.paths(atlas, trace).entries()) {
      yield* Console.log(
        `  #${index} ${path.target}: ${path.node.slice(2)} ${path.index ?? ''} ${path.startup.toFixed(2)}..${path.total.toFixed(2)} rows=${path.rows}${path.isParameterized ? ' param' : ''}${path.isSorted ? ' sorted' : ''}${path.disabled > 0 ? ' disabled' : ''} ${path.rejected ? 'REJECTED' : path.replacedBy === undefined ? 'kept' : `replaced by #${path.replacedBy}`}${path.isCheapest ? ' CHEAPEST' : ''}`
      );
    }
  }

  for (const name of options.in) {
    for (let frame = 0, shown = 0; frame < trace.frames.count && shown < 3; frame += 1) {
      const functionIndex = trace.frames.functionIndex[frame] ?? 0;

      if (Atlas.nameOf(atlas, functionIndex) !== name) continue;

      const detail = detailOf(functionIndex);

      if (detail === undefined) continue;

      shown += 1;
      yield* Console.log(`  -- ${name}() ${Atlas.pathOf(atlas, functionIndex)}:${detail.line}`);

      for (const { event, site } of Explain.ownEvents(atlas, trace, frame)) {
        const value = detail.values.find((candidate) => candidate.site === site);
        const comparison = detail.comparisons.find((candidate) => candidate.site === site);

        if (value !== undefined) {
          const read = Explain.valueAt(atlas, trace, event);

          const label =
            value.enumName === undefined || read?._tag !== 'Integer'
              ? undefined
              : atlas.index.enums[value.enumName]?.[read.value];

          yield* Console.log(`     ${value.line}: ${value.name} = ${label ?? show(read)}`);
        } else if (comparison !== undefined) {
          yield* Console.log(
            `     ${comparison.line}: ${sourceOf(functionIndex)[comparison.line - 1]?.trim()}  [${show(Explain.valueAt(atlas, trace, event, 0))} vs ${show(Explain.valueAt(atlas, trace, event, 1))}]`
          );
        }
      }

      const last = trace.frames.end[frame] ?? 0;

      yield* Console.log(`     returns ${show(Explain.valueAt(atlas, trace, last))}`);
    }
  }

  return trace;
});

const showForks = Effect.fnUntraced(function* (
  left: Trace.Trace,
  right: Trace.Trace,
  shown: number
) {
  const startedAt = performance.now();
  const comparison = Fork.compare(atlas, left, right);

  yield* Console.log(
    `\n=== ${comparison.forks.length} forks${comparison.isWhole ? '' : ', up to where a log ran out of room'} (${(performance.now() - startedAt).toFixed(0)} ms)`
  );

  const biggest = comparison.forks
    .toSorted((one, other) => Math.max(...other.detour) - Math.max(...one.detour))
    .slice(0, shown);

  for (const fork of comparison.forks.filter(
    (candidate, index) => index < 5 || biggest.includes(candidate)
  )) {
    const detail = detailOf(fork.functionIndex);

    const decision =
      detail === undefined ? undefined : Explain.explain(atlas, [left, right], fork, detail);

    const side = (index: 0 | 1): string => {
      const found = decision?.sides[index];

      if (fork.rounds !== undefined) return `${fork.rounds[index]} times`;

      return found === undefined
        ? ''
        : `${found.outcome}${found.compared === undefined ? '' : ` [${show(found.compared[0])} vs ${show(found.compared[1])}]`}`;
    };

    const loop = detail?.regions.find(
      ([, , , , , count]) =>
        count.length === 1 &&
        count[0] === (fork.next[0] ?? 0) - (atlas.baseOfFunction[fork.functionIndex] ?? 0)
    )?.[1];

    const line = fork.kind === 'Rounds' ? loop : decision?.startLine;

    yield* Console.log(
      `@${fork.events[0]}/${fork.events[1]} ${fork.kind} ${Atlas.nameOf(atlas, fork.functionIndex)} ${Atlas.pathOf(atlas, fork.functionIndex)}:${line ?? '?'} detour ${fork.detour[0]}|${fork.detour[1]}  ${side(0)} | ${side(1)}\n      ${line === undefined ? '' : sourceOf(fork.functionIndex)[line - 1]?.trim()}`
    );
  }
});

const command = Command.make(
  'explore',
  {
    queries: Argument.String('query').pipe(Argument.variadic({ min: 1 })),
    setup: Flag.String('setup').pipe(
      Flag.atLeast(0),
      Flag.withDescription('SQL to run first, or @file to read it from a file')
    ),
    in: Flag.String('in').pipe(
      Flag.atLeast(0),
      Flag.withDescription('Show what the first calls of this C function saw')
    ),
    paths: Flag.Boolean('paths').pipe(
      Flag.withDefault(false),
      Flag.withDescription('List the paths that the planner weighed up')
    ),
    forks: Flag.Int('forks').pipe(
      Flag.withDefault(14),
      Flag.withDescription('How many of the places where two queries parted ways to show')
    ),
    warm: Flag.Int('warm').pipe(
      Flag.withDefault(2),
      Flag.withDescription('How often to run each query before recording it')
    ),
  },
  Effect.fnUntraced(function* ({ queries, setup, forks, ...options }) {
    const files = yield* FileSystem.FileSystem;
    const postgres = yield* Effect.promise(() => NodeServer.boot());

    for (const sql of setup) {
      yield* run(
        postgres,
        sql.startsWith('@') ? yield* files.readFileString(sql.slice(1)) : sql,
        false
      );
    }

    const [left, right] = yield* Effect.forEach(queries, (sql) => showRun(postgres, sql, options));

    if (left !== undefined && right !== undefined) yield* showForks(left, right, forks);
  })
).pipe(
  Command.withDescription(
    'Run queries in the built Postgres, and see where the first two part ways'
  )
);

Command.run(command, { version: '0.0.0' }).pipe(
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain
);
