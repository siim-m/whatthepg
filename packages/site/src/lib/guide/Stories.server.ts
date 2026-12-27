import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as Atlas from '@whatthepg/trace/Atlas';
import * as Schema from 'effect/Schema';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { reports } from '#lib/data/Reports.server.ts';
import { experiments, savedRun, type RecordingKey } from '#lib/debugger/Experiments.ts';
import { decisionOf } from '#lib/debugger/LimitEvidence.ts';
import { count } from '#lib/figures/Format.ts';
import * as Call from '#lib/journey/Call.ts';
import { framesOf } from '#lib/run/Look.ts';
import { decode } from '#lib/run/Recording.ts';
import { make, rows, type Run } from '#lib/run/Run.ts';

export interface SourceLine {
  readonly number: number;
  readonly text: string;
  readonly focus: boolean;
}

export interface Excerpt {
  readonly file: string;
  readonly path: string;
  readonly fn: string;
  readonly line: number;
  readonly code: string;
  readonly lines: readonly SourceLine[];
  readonly labelA: string;
  readonly labelB: string;
  readonly valueA: string;
  readonly valueB: string;
  readonly traceTarget: string;
}

export interface HomeCard {
  readonly slug: 'sixth' | 'limit' | 'pagination' | 'already';
  readonly preset: RecordingKey;
  readonly title: string;
  readonly question: string;
  readonly sqlLabel: string;
  readonly metricA: { readonly label: string; readonly value: string; readonly slow?: boolean };
  readonly metricB: { readonly label: string; readonly value: string; readonly slow?: boolean };
  readonly receipt: {
    readonly file: string;
    readonly line: number;
    readonly code: string;
    readonly valueA: string;
    readonly valueB: string;
  };
}

const unpack = (path: string) => new Uint8Array(gunzipSync(readFileSync('static/' + path + '.gz')));

const openAtlas = () => {
  const index = Schema.decodeSync(Schema.fromJsonString(Atlas.Index))(
    new TextDecoder().decode(unpack('atlas/index.json'))
  );

  const atlas = Atlas.make(index);
  const cache = new Map<RecordingKey, readonly Run[]>();

  const loadRuns = (key: RecordingKey) => {
    const known = cache.get(key);

    if (known) return known;
    const runs = decode(unpack(`recordings/${key}.bin`)).map((parts) => make(atlas, parts));
    cache.set(key, runs);

    return runs;
  };

  const source: Pick<Lab, 'functionSource'> = {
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

  const dedent = (raw: readonly string[]): readonly string[] => {
    const expanded = raw.map((line) => line.replaceAll('\t', '  '));

    const indents = expanded
      .filter((line) => line.trim().length > 0)
      .map((line) => line.length - line.trimStart().length);

    const min = indents.length ? Math.min(...indents) : 0;

    return expanded.map((line) => line.slice(min));
  };

  const excerpt = async (
    runs: readonly [Run, Run],
    fnName: string,
    line: number,
    before: number,
    after: number,
    labels: readonly [string, string],
    frameAt: readonly [number, number] = [0, 0],
    fallbackA?: string
  ): Promise<Excerpt> => {
    const readNote = async (run: Run, at: number) => {
      const frames = framesOf(atlas, run.trace, fnName);
      const frame = frames.at(at);

      if (frame === undefined) return undefined;
      const fnIdx = run.trace.frames.functionIndex[frame];

      if (fnIdx === undefined) return undefined;
      const src = await source.functionSource(fnIdx);
      const call = Call.read(atlas, run.trace, src, frame);
      const note = call.notes.findLast((n) => n.line === line && n.event < run.trace.completeUntil);

      return { src, note };
    };

    const [a, b] = await Promise.all([
      readNote(runs[0], frameAt[0]),
      readNote(runs[1], frameAt[1]),
    ]);

    const src = b?.src ?? a?.src;

    if (!src) throw new Error(`Missing source for ${fnName}:${line}`);

    const rawLines = src.lines.slice(line - 1 - before, line + after);
    const cleaned = dedent(rawLines);

    const lines: SourceLine[] = cleaned.map((text, idx) => {
      const number = line - before + idx;

      return { number, text, focus: number === line };
    });

    const valueA = a?.note?.text ?? fallbackA ?? 'not reached';
    const valueB = b?.note?.text ?? 'not reached';

    return {
      file: src.path.split('/').at(-1) ?? src.path,
      path: src.path,
      fn: fnName,
      line,
      code: src.lines[line - 1]?.trim() ?? '',
      lines,
      labelA: labels[0],
      labelB: labels[1],
      valueA,
      valueB,
      traceTarget: `${fnName}:${line}`,
    };
  };

  const pairFor = (key: RecordingKey): readonly [Run, Run] => {
    const scenario = experiments.find((e) => e.key === key);

    if (!scenario) throw new Error('Missing experiment ' + key);
    const runs = loadRuns(key);

    return [savedRun(scenario, 0, runs), savedRun(scenario, 1, runs)];
  };

  return { atlas, source, excerpt, pairFor };
};

const shortVal = (text: string) => text.replace(/ is (?:true|false)$/u, '');

const fmtMs = (ms: number) =>
  ms < 10
    ? ms.toFixed(1) + ' ms'
    : ms < 1000
      ? Math.round(ms) + ' ms'
      : (ms / 1000).toFixed(2) + ' s';

const fmt2 = (raw: string) => {
  const n = Number(raw.replaceAll(',', ''));

  return Number.isFinite(n) ? n.toFixed(2) : raw;
};

const cleanReceiptCode = (code: string) =>
  code
    .replace(/^\(/u, '')
    .replace(/\s*\|\|$/u, '')
    .trim();

let cached: ReturnType<typeof computeStories> | undefined;

const computeStories = async () => {
  const { summary } = reports();
  const { atlas, source, excerpt, pairFor } = openAtlas();

  const sixthRuns = pairFor('sixth');
  const limitRuns = pairFor('limit');
  const pagesRuns = pairFor('pages');
  const alreadyRuns = pairFor('already');

  const [
    sixthLine,
    sixthCostLine,
    limitFuzzLine,
    limitFinalLine,
    pagesLine,
    alreadyMulLine,
    alreadyLoopLine,
  ] = await Promise.all([
    excerpt(sixthRuns, 'choose_custom_plan', 1212, 5, 3, ['Run 5', 'Run 6'], [0, 0]),
    excerpt(sixthRuns, 'choose_custom_plan', 1227, 3, 3, ['Run 5', 'Run 6'], [0, 1], 'not reached'),
    excerpt(limitRuns, 'compare_path_costs_fuzzily', 199, 4, 4, ['LIMIT 33', 'LIMIT 34'], [0, 0]),
    excerpt(
      limitRuns,
      'compare_path_costs',
      97,
      2,
      3,
      ['LIMIT 33', 'LIMIT 34'],
      [0, 0],
      'eliminated earlier'
    ),
    excerpt(pagesRuns, 'tuplesort_puttuple_common', 1139, 2, 5, ['Page 1', 'Page 2'], [20, 20]),
    excerpt(
      alreadyRuns,
      'clauselist_selectivity_ext',
      255,
      2,
      3,
      ['City only', 'City + country'],
      [0, 0],
      '1 filter (not multiplied)'
    ),
    excerpt(
      alreadyRuns,
      'initial_cost_nestloop',
      3432,
      3,
      3,
      ['City only', 'City + country'],
      [0, 0]
    ),
  ]);

  const [limit33Decision, limit34Decision] = await Promise.all([
    decisionOf(source, atlas, limitRuns[0]),
    decisionOf(source, atlas, limitRuns[1]),
  ]);

  if (!limit33Decision || !limit34Decision)
    throw new Error('Could not verify LIMIT 33/34 cost comparisons from saved recordings.');

  const limitFuzzVerified: Excerpt = {
    ...limitFuzzLine,
    valueA: `${limit33Decision.margin.left} > ${limit33Decision.margin.right} is false`,
    valueB: `${limit34Decision.margin.left} > ${limit34Decision.margin.right} is true`,
  };

  const limitFinalVerified: Excerpt = {
    ...limitFinalLine,
    valueA: 'Date plan pruned earlier',
    valueB: limit34Decision.final
      ? `${limit34Decision.final.left} < ${limit34Decision.final.right} is true`
      : limitFinalLine.valueB,
  };

  const sixth5 = summary.sixth.executions[4];
  const sixth6 = summary.sixth.executions[5];
  const lim33 = summary.limit.points.find((p) => p.limit === 33);
  const lim34 = summary.limit.points.find((p) => p.limit === 34);
  const alreadyCity = summary.already.measured.find((m) => m.signUps === 0 && !m.hasCondition);
  const alreadyBoth = summary.already.measured.find((m) => m.signUps === 0 && m.hasCondition);

  if (!sixth5 || !sixth6 || !lim33 || !lim34 || !alreadyCity || !alreadyBoth) {
    throw new Error('Missing expected summary entries for featured stories.');
  }

  const page1Rows = rows(pagesRuns[0]);
  const page2Rows = rows(pagesRuns[1]);
  const p1Ids = new Set(page1Rows.map((r) => r[0]));
  const repeatedCount = page2Rows.filter((r) => p1Ids.has(r[0])).length;

  const cards: readonly HomeCard[] = [
    {
      slug: 'sixth',
      preset: 'sixth',
      title: 'The 6th run',
      question: 'Why does the exact same query slow down on the 6th run?',
      sqlLabel: "EXECUTE recent('cancelled') · Run 5 → 6",
      metricA: {
        label: 'Run 5',
        value: `${fmtMs(sixth5.milliseconds)} · ${count(sixth5.pages)} pages`,
      },
      metricB: {
        label: 'Run 6',
        value: `${fmtMs(sixth6.milliseconds)} · ${count(sixth6.pages)} pages`,
        slow: true,
      },
      receipt: {
        file: sixthLine.file,
        line: sixthLine.line,
        code: sixthLine.code,
        valueA: shortVal(sixthLine.valueA),
        valueB: shortVal(sixthLine.valueB),
      },
    },
    {
      slug: 'limit',
      preset: 'limit',
      title: 'LIMIT 33 vs 34',
      question: 'Can asking for one more row make a query 40× faster?',
      sqlLabel: 'ORDER BY id LIMIT 33 → 34',
      metricA: {
        label: 'LIMIT 33',
        value: `${fmtMs(lim33.milliseconds)} · ${count(lim33.rowsRead)} rows`,
        slow: true,
      },
      metricB: {
        label: 'LIMIT 34',
        value: `${fmtMs(lim34.milliseconds)} · ${count(lim34.rowsRead)} rows`,
      },
      receipt: {
        file: limitFuzzVerified.file,
        line: limitFuzzVerified.line,
        code: limitFuzzVerified.code,
        valueA: `${fmt2(limit33Decision.margin.left)} > ${fmt2(limit33Decision.margin.right)}`,
        valueB: `${fmt2(limit34Decision.margin.left)} > ${fmt2(limit34Decision.margin.right)}`,
      },
    },
    {
      slug: 'pagination',
      preset: 'pages',
      title: 'Page 1 vs Page 2',
      question: 'Why does the same person appear on two pages?',
      sqlLabel: 'ORDER BY country LIMIT 10 OFFSET 0 → 10',
      metricA: { label: '20 rows returned', value: `${20 - repeatedCount} people` },
      metricB: { label: 'Duplicates', value: `${repeatedCount} on both pages`, slow: true },
      receipt: {
        file: pagesLine.file,
        line: pagesLine.line,
        code: cleanReceiptCode(pagesLine.code),
        valueA: shortVal(pagesLine.valueA),
        valueB: shortVal(pagesLine.valueB),
      },
    },
    {
      slug: 'already',
      preset: 'already',
      title: 'Already true',
      question: 'Why does adding a true condition make a query 50× slower?',
      sqlLabel: "city = 'Reykjavik' + AND country = 'Iceland'",
      metricA: {
        label: 'City only',
        value: `${fmtMs(alreadyCity.milliseconds)} · ${count(alreadyCity.scans)} scans`,
      },
      metricB: {
        label: '+ Country',
        value: `${fmtMs(alreadyBoth.milliseconds)} · ${count(alreadyBoth.scans)} scans`,
        slow: true,
      },
      receipt: {
        file: alreadyLoopLine.file,
        line: alreadyLoopLine.line,
        code: alreadyLoopLine.code,
        valueA: shortVal(alreadyLoopLine.valueA),
        valueB: shortVal(alreadyLoopLine.valueB),
      },
    },
  ];

  return {
    cards,
    sixth: {
      facts: summary.sixth,
      excerpt: sixthLine,
      costExcerpt: sixthCostLine,
    },
    limit: {
      facts: summary.limit,
      costs: [
        { id: limit33Decision.id, date: limit33Decision.date },
        { id: limit34Decision.id, date: limit34Decision.date },
      ] as const,
      excerpt: limitFuzzVerified,
      finalExcerpt: limitFinalVerified,
    },
    pagination: {
      facts: summary.pages,
      page1: page1Rows,
      page2: page2Rows,
      excerpt: pagesLine,
    },
    already: {
      facts: summary.already,
      multiplyExcerpt: alreadyMulLine,
      loopExcerpt: alreadyLoopLine,
    },
  };
};

export const storiesData = () => (cached ??= computeStories());
