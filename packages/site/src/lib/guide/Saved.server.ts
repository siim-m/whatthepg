import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as Atlas from '@whatthepg/trace/Atlas';
import * as Schema from 'effect/Schema';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import type { Pair, Side } from '#lib/debugger/Experiments.ts';
import { analyze, evidenceOf, loadSaved, type Sample } from '#lib/limit/Model.ts';
import { decode } from '#lib/run/Recording.ts';
import { make } from '#lib/run/Run.ts';
import { chartOf, returnAfter, comparisonClip, type PreviewRun } from './TraceChart.ts';

const unpack = (path: string) => new Uint8Array(gunzipSync(readFileSync('static/' + path + '.gz')));

const readAtlas = () => {
  const index = Schema.decodeSync(Schema.fromJsonString(Atlas.Index))(
    new TextDecoder().decode(unpack('atlas/index.json'))
  );

  const atlas = Atlas.make(index);
  const runs = decode(unpack('recordings/limit.bin')).map((parts) => make(atlas, parts));

  const source: Pick<Lab, 'functionSource' | 'recording'> = {
    async recording() {
      return runs;
    },
    async functionSource(functionIndex) {
      const file = index.fileOf[functionIndex];

      if (file === undefined) throw new Error('Missing PostgreSQL source file');

      const sourceFile = Schema.decodeSync(Schema.fromJsonString(Atlas.FileDetail))(
        new TextDecoder().decode(unpack('atlas/files/' + file + '.json'))
      );

      const detail = sourceFile.functions.find(
        (f) => f.line === index.lines[functionIndex] && f.name === index.names[functionIndex]
      );

      if (!detail) throw new Error('Missing PostgreSQL function');

      return {
        functionIndex,
        detail,
        lines: new TextDecoder('latin1')
          .decode(unpack('atlas/source/' + file + '.txt'))
          .split('\n'),
        path: sourceFile.path,
        isGenerated: sourceFile.isGenerated,
      };
    },
  };

  return { atlas, source };
};

/** Only ship the small picture and the verified comparison, never the full recording on page load. */
export const savedExample = async (sample: Sample) => {
  const { atlas, source } = readAtlas();
  const pair = await loadSaved(source);
  const report = analyze(pair, sample);
  const proof = await evidenceOf(source, atlas, pair);

  if (
    !proof ||
    !report.classic ||
    !report.estimate ||
    !report.expected ||
    !report.left.checked ||
    !report.right.checked
  )
    throw new Error(
      'The saved example has changed. Check the explanation against the current recordings.'
    );
  const { line, event, expression, operator, call, left, right } = proof.final;

  const preview = (side: Side, checked: number): PreviewRun => {
    const { run, sql } = pair[side];
    const checks = comparisonClip(proof.costs[side]);

    if (
      checks.length !== 3 ||
      checks.some(
        (test, i) =>
          test.event <= (checks[i - 1]?.event ?? -1) || test.event >= run.trace.completeUntil
      )
    )
      throw new Error('The saved comparison cannot be replayed in order.');

    return {
      chart: chartOf(atlas, run),
      sql,
      limit: side === 0 ? report.left.returned : report.right.returned,
      checked,
      checks,
    };
  };

  const previews: Pair<PreviewRun> = [
    preview(0, report.left.checked),
    preview(1, report.right.checked),
  ];

  const example = {
    chart: previews[1].chart,
    sql: pair[1].sql,
    exit: returnAfter(proof.final, pair[1].run),
    passed: proof.final.passed,
    line,
    event,
    expression,
    operator,
    fn: call.source.detail.name,
    file: call.source.path,
    left,
    right,
    expected: report.expected,
    estimate: report.estimate,
    checked: report.left.checked,
    matches: report.right.checked,
  };

  return { example, previews };
};
