import { readFileSync } from 'node:fs';
import { Check } from '@wyq/engine/verify/LineCounts';
import { Replay } from '@wyq/engine/verify/Statements';
import * as Schema from 'effect/Schema';
import { Summary } from '#lib/chapters/Summary.ts';

// SYNC: packages/site/scripts/Record.ts and Assets.ts write these files before the site is built.
const files = {
  summary: 'static/recordings/summary.json',
  check: 'static/engine/check.json',
  replay: 'static/engine/replay.json',
};

const read = <S extends Schema.Top & { readonly DecodingServices: never }>(
  file: string,
  schema: S
): S['Type'] => Schema.decodeSync(Schema.fromJsonString(schema))(readFileSync(file, 'utf8'));

export const load = () => ({
  summary: read(files.summary, Summary),
  check: read(files.check, Check),
  replay: read(files.replay, Replay),
});
