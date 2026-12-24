import { readdirSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';
import * as Atlas from '@wyq/trace/Atlas';
import * as Explain from '@wyq/trace/Explain';
import * as Fork from '@wyq/trace/Fork';
import * as Plan from '@wyq/trace/Plan';
import * as Probe from '@wyq/trace/Probe';
import * as Trace from '@wyq/trace/Trace';
import * as Wire from '@wyq/trace/Wire';
import * as Schema from 'effect/Schema';
import { loadModule } from './runtime/LoadModule.ts';
import * as Postgres from './runtime/Postgres.ts';

const engineRoot = `${import.meta.dirname}/..`;

const { values: flags, positionals: queries } = parseArgs({
  allowPositionals: true,
  options: {
    setup: { type: 'string', multiple: true, default: [] },
    in: { type: 'string', multiple: true, default: [] },
    paths: { type: 'boolean', default: false },
    plan: { type: 'boolean', default: false },
    forks: { type: 'string', default: '14' },
    warm: { type: 'string', default: '2' },
    data: { type: 'string', default: `${engineRoot}/.work/wasm/data` },
  },
});

const directory = function* (from: string, to: string): Generator<Postgres.File> {
  yield { path: to, mode: 0o700, data: undefined };

  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const [source, path] = [`${from}/${entry.name}`, `${to}/${entry.name}`];

    if (entry.isDirectory()) yield* directory(source, path);
    else yield { path, mode: 0o600, data: readFileSync(source) };
  }
};

const files = function* (): Generator<Postgres.File> {
  yield* directory(`${engineRoot}/.work/wasm/root/share`, '/pg/share');
  yield* directory(`${engineRoot}/.work/wasm/root/lib`, '/pg/lib');
  yield* directory(flags.data, '/pg/data');
  yield { path: '/pg/bin', mode: 0o700, data: undefined };
  yield { path: '/pg/bin/postgres', mode: 0o700, data: new Uint8Array() };
};

const readAtlasFile = (path: string): string =>
  gunzipSync(readFileSync(`${engineRoot}/dist/wasm/atlas/${path}.gz`)).toString('latin1');

const atlas = Atlas.make(
  Schema.decodeSync(Schema.fromJsonString(Atlas.Index))(readAtlasFile('index.json'))
);

const createModule = await loadModule(`${engineRoot}/dist/wasm/postgres.mjs`);

const postgres = await Postgres.boot(createModule, files(), {
  onLog: (line) => line.trim() !== '' && console.error(line),
});

const run = (sql: string, recorded: boolean) => {
  const result = postgres.run(sql, { recorded });
  const reply = Wire.read(result.reply);

  if (reply.error !== undefined) console.log(`! ${reply.error.message} (${sql.slice(0, 80)})`);

  return { result, reply };
};

for (const sql of flags.setup)
  run(sql.startsWith('@') ? readFileSync(sql.slice(1), 'utf8') : sql, false);

const describePlan = (node: Plan.PlanNode, depth = 0): string =>
  [
    `${'  '.repeat(depth)}${Plan.title(node)} cost=${node['Startup Cost']}..${node['Total Cost']} rows=${node['Plan Rows']} actual=${node['Actual Rows']}x${node['Actual Loops']}` +
      ` hit=${node['Shared Hit Blocks']} read=${node['Shared Read Blocks']} dirtied=${node['Shared Dirtied Blocks']} temp=${node['Temp Written Blocks']}` +
      ` ${node['Index Cond'] ?? node.Filter ?? node['Hash Cond'] ?? node['Sort Method'] ?? ''}` +
      ` ${node['Sort Space Type'] ?? ''} ${node['Sort Space Used'] ?? ''} ${node['Heap Fetches'] === undefined ? '' : `heap fetches ${node['Heap Fetches']}`}`,
    ...(node.Plans ?? []).map((child) => describePlan(child, depth + 1)),
  ].join('\n');

const details = new Map<number, Atlas.FileDetail>();
const sources = new Map<number, ReadonlyArray<string>>();

const detailOf = (functionIndex: number): Atlas.FunctionDetail | undefined => {
  const file = atlas.index.fileOf[functionIndex] ?? 0;
  let detail = details.get(file);

  if (detail === undefined) {
    detail = Schema.decodeSync(Schema.fromJsonString(Atlas.FileDetail))(
      readAtlasFile(`files/${file}.json`)
    );
    details.set(file, detail);
  }

  return detail.functions.find(
    (candidate) =>
      candidate.line === atlas.index.lines[functionIndex] &&
      candidate.name === atlas.index.names[functionIndex]
  );
};

const sourceOf = (functionIndex: number): ReadonlyArray<string> => {
  const file = atlas.index.fileOf[functionIndex] ?? 0;
  let source = sources.get(file);

  if (source === undefined) {
    source = readAtlasFile(`source/${file}.txt`).split('\n');
    sources.set(file, source);
  }

  return source;
};

const show = (value: Explain.Value | undefined): string =>
  value === undefined
    ? '?'
    : value._tag === 'Pointer'
      ? `0x${value.value.toString(16)}`
      : String(value.value);

const runs = queries.map((sql) => {
  for (let count = 0; count < Number(flags.warm); count += 1) run(sql, false);

  const { result, reply } = run(sql, true);
  const trace = Trace.decode(atlas, result.words, result.counts);
  const totals = Trace.totals(atlas, trace);

  console.log(`\n=== ${sql}`);
  console.log(
    `${result.milliseconds.toFixed(1)} ms, ${trace.eventCount} events, ${totals.calls} calls of ${totals.functions} functions in ${totals.files} files, ${reply.results.at(-1)?.tag}`
  );
  console.log(JSON.stringify(reply.results.at(-1)?.rows.slice(0, 4)));

  for (const plan of result.plans) console.log(describePlan(Plan.parse(plan)));

  if (flags.paths) {
    for (const [index, path] of Probe.paths(
      trace,
      atlas.index.enums['NodeTag'] ?? {},
      atlas.index.enums['UpperRelationKind'] ?? {}
    ).entries()) {
      console.log(
        `  #${index} ${path.target}: ${path.node.slice(2)} ${path.index ?? ''} ${path.startup.toFixed(2)}..${path.total.toFixed(2)} rows=${path.rows}${path.isParameterized ? ' param' : ''}${path.isSorted ? ' sorted' : ''}${path.disabled > 0 ? ' disabled' : ''} ${path.rejected ? 'REJECTED' : path.replacedBy === undefined ? 'kept' : `replaced by #${path.replacedBy}`}${path.isCheapest ? ' CHEAPEST' : ''}`
      );
    }
  }

  for (const name of flags.in) {
    for (let frame = 0, shown = 0; frame < trace.frames.count && shown < 3; frame += 1) {
      const functionIndex = trace.frames.functionIndex[frame] ?? 0;

      if (Atlas.nameOf(atlas, functionIndex) !== name) continue;

      const detail = detailOf(functionIndex);

      if (detail === undefined) continue;

      shown += 1;
      console.log(`  -- ${name}() ${Atlas.pathOf(atlas, functionIndex)}:${detail.line}`);

      for (const { event, site } of Explain.ownEvents(atlas, trace, frame)) {
        const value = detail.values.find((candidate) => candidate.site === site);
        const comparison = detail.comparisons.find((candidate) => candidate.site === site);

        if (value !== undefined) {
          const read = Explain.valueAt(atlas, trace, event);

          const label =
            value.enumName === undefined || read?._tag !== 'Integer'
              ? undefined
              : atlas.index.enums[value.enumName]?.[read.value];

          console.log(`     ${value.line}: ${value.name} = ${label ?? show(read)}`);
        } else if (comparison !== undefined) {
          console.log(
            `     ${comparison.line}: ${sourceOf(functionIndex)[comparison.line - 1]?.trim()}  [${show(Explain.valueAt(atlas, trace, event, 0))} vs ${show(Explain.valueAt(atlas, trace, event, 1))}]`
          );
        }
      }

      const last = trace.frames.end[frame] ?? 0;

      console.log(`     returns ${show(Explain.valueAt(atlas, trace, last))}`);
    }
  }

  return trace;
});

const [left, right] = runs;

if (left !== undefined && right !== undefined) {
  const startedAt = performance.now();
  const comparison = Fork.compare(atlas, left, right);

  console.log(
    `\n=== ${comparison.forks.length} forks (${(performance.now() - startedAt).toFixed(0)} ms)`
  );

  const biggest = comparison.forks
    .toSorted((one, other) => Math.max(...other.detour) - Math.max(...one.detour))
    .slice(0, Number(flags.forks));

  for (const fork of comparison.forks.filter(
    (candidate, index) => index < 5 || biggest.includes(candidate)
  )) {
    const detail = detailOf(fork.functionIndex);

    const decision =
      detail === undefined ? undefined : Explain.explain(atlas, left, right, fork, detail);

    const side = (index: 0 | 1): string => {
      const found = decision?.sides[index];

      return found === undefined
        ? ''
        : `T${found.whenTrue}/F${found.whenFalse}${found.compared === undefined ? '' : ` [${show(found.compared[0])} vs ${show(found.compared[1])}]`}`;
    };

    console.log(
      `@${fork.events[0]}/${fork.events[1]} ${Atlas.nameOf(atlas, fork.functionIndex)} ${Atlas.pathOf(atlas, fork.functionIndex)}:${decision?.startLine ?? '?'} detour ${fork.detour[0]}|${fork.detour[1]}  ${side(0)} | ${side(1)}\n      ${decision === undefined ? '' : sourceOf(fork.functionIndex)[decision.startLine - 1]?.trim()}`
    );
  }
}
