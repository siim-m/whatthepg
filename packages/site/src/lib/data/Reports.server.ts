import { readFileSync } from 'node:fs';
import { Check } from '@whatthepg/engine/verify/LineCounts';
import { Replay } from '@whatthepg/engine/verify/Statements';
import * as Schema from 'effect/Schema';
import { Summary } from '#lib/chapters/Summary.ts';
import { publicAddress } from '#lib/guide/Address.server.ts';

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

export const reports = () => ({
  summary: read(files.summary, Summary),
  check: read(files.check, Check),
  replay: read(files.replay, Replay),
  address: publicAddress(),
});
