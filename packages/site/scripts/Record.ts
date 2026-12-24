import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import * as NodeServer from '@wyq/engine/runtime/NodeServer';
import type { Postgres } from '@wyq/engine/runtime/Postgres';
import { Sessions, sessionsFile } from '@wyq/engine/verify/Statements';
import * as Schema from 'effect/Schema';
import * as AlreadyTrue from '#lib/chapters/AlreadyTrue.ts';
import * as Breeding from '#lib/chapters/Breeding.ts';
import * as LimitCliff from '#lib/chapters/LimitCliff.ts';
import * as Lookup from '#lib/chapters/Lookup.ts';
import * as NextPage from '#lib/chapters/NextPage.ts';
import * as OneLetter from '#lib/chapters/OneLetter.ts';
import * as SixthRun from '#lib/chapters/SixthRun.ts';
import * as Summary from '#lib/chapters/Summary.ts';
import * as TrashDay from '#lib/chapters/TrashDay.ts';
import * as Recording from '#lib/run/Recording.ts';
import * as Run from '#lib/run/Run.ts';
import type { Runner } from '#lib/run/Runner.ts';

const target = new URL('../static/recordings/', import.meta.url);

const { atlas } = NodeServer.openAtlas();

const sessions: Array<{
  readonly name: string;
  readonly statements: Array<Sessions[number]['statements'][number]>;
}> = [];

const runAndNote = (server: Postgres, sql: string, isRecorded: boolean) => {
  const result = server.run(sql, { recorded: isRecorded });

  sessions.at(-1)?.statements.push({ sql, reply: result.reply, plans: result.plans });

  return result;
};

let current: { readonly name: string; readonly server: Postgres } | undefined;

const runner: Runner = {
  run: async (session, sql, { isRecorded = true, warmUps = 0 } = {}) => {
    let server = current?.name === session.name ? current.server : undefined;

    if (server === undefined) {
      server = await NodeServer.boot();
      sessions.push({ name: session.name, statements: [] });

      for (const step of session.setup) runAndNote(server, step, false);

      current = { name: session.name, server };
    }

    for (let time = 0; time < warmUps; time += 1) runAndNote(server, sql, false);

    const run = Run.make(atlas, {
      ...runAndNote(server, sql, isRecorded),
      sql,
      isLive: false,
    });

    if (run.reply.error !== undefined) throw new Error(`${run.reply.error.message}: ${sql}`);

    return run;
  },
};

type Facts =
  | LimitCliff.Facts
  | NextPage.Facts
  | SixthRun.Facts
  | AlreadyTrue.Facts
  | OneLetter.Facts
  | TrashDay.Facts
  | Breeding.Facts
  | Record<string, never>;

const write = (name: string, runs: ReadonlyArray<Run.Run>, facts: Facts = {}): void => {
  const packed = gzipSync(Recording.encode(runs.map(({ parts }) => parts)), { level: 9 });
  const text = JSON.stringify(facts);

  writeFileSync(new URL(`${name}.bin.gz`, target), packed);
  writeFileSync(new URL(`${name}.json.gz`, target), gzipSync(text, { level: 9 }));
  console.log(`${name}: runs ${Math.round(packed.length / 1024)} kB, facts ${text.length} bytes`);
};

rmSync(target, { recursive: true, force: true });

mkdirSync(target, { recursive: true });

const lookup = await Lookup.record(runner);
const [whole, decimal] = lookup;

write('lookup', lookup);

const limit = await LimitCliff.measure(atlas, runner);

write('limit', await LimitCliff.record(runner, limit), limit);

const pages = await NextPage.measure(runner);

write('pages', await NextPage.record(runner), pages);

const sixth = await SixthRun.measure(atlas, runner);

write('sixth', sixth.runs, sixth.facts);

const already = await AlreadyTrue.measure(runner);

write('already', already.runs, already.facts);

const letters = await OneLetter.measure(runner);

write('letters', await OneLetter.record(runner, letters), letters);

const trash = await TrashDay.measure(atlas, runner);

write('trash', trash.runs, trash.facts);

const breeding = await Breeding.measure(atlas, runner);

write('breeding', breeding.runs, breeding.facts);

if (whole === undefined || decimal === undefined) throw new Error('The lookup did not run');

const summary: Summary.Summary = {
  sourceLines: atlas.index.files.reduce((total, { lines }) => total + lines, 0),
  sites: atlas.siteCount - atlas.index.firstSite,
  lookup: { whole: Summary.tripOf(whole), decimal: Summary.tripOf(decimal) },
  limit,
  pages: Summary.summarizePages(pages),
  sixth: sixth.facts,
  already: already.facts,
  letters: Summary.summarizeLetters(letters),
  trash: Summary.summarizeTrash(trash.facts),
  breeding: breeding.facts,
};

writeFileSync(
  new URL('summary.json', target),
  Schema.encodeSync(Schema.fromJsonString(Summary.Summary))(summary)
);

writeFileSync(sessionsFile, Schema.encodeSync(Schema.fromJsonString(Sessions))(sessions));
