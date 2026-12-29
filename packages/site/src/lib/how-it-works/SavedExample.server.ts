import { openSavedFiles } from '#lib/data/SavedFiles.server.ts';
import type { Pair, Side } from '#lib/tracer/Experiments.ts';
import { analyze, evidenceOf, loadSaved, type Sample } from './LimitExample.ts';
import { chartOf, returnAfter, comparisonClip, type PreviewRun } from './TraceChart.ts';

/** Only ship the small picture and the verified comparison, never the full recording on page load. */
export const savedExample = async (sample: Sample) => {
  const files = openSavedFiles();
  const pair = await loadSaved(files);
  const report = analyze(pair, sample);
  const proof = await evidenceOf(files, files.atlas, pair);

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
      chart: chartOf(files.atlas, run),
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
