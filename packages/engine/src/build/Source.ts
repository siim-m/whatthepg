import * as Crypto from 'node:crypto';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Schema from 'effect/Schema';
import { sourceRoot, workRoot } from './Paths.ts';
import { run } from './Run.ts';

const version = '19.0';

const url = `https://ftp.postgresql.org/pub/source/v${version}/postgresql-${version}.tar.bz2`;

/** SOURCE: postgresql-19.0.tar.bz2.sha256, which postgresql.org publishes beside the release. */
const checksum = 'a89fd70efbad6a08c7dbed8d4872e3af30170d9e5ca9dc7906523be95b4e692d';

export class WrongChecksum extends Schema.TaggedError<
  WrongChecksum,
  { readonly brand: unique symbol }
>()('WrongChecksum', { url: Schema.String, expected: Schema.String, found: Schema.String }) {
  override get message(): string {
    return `${this.url} has the checksum ${this.found}, where postgresql.org publishes ${this.expected}. It has been deleted, so run this again.`;
  }
}

const download = Effect.fnUntraced(function* (archive: string) {
  const files = yield* FileSystem.FileSystem;
  const draft = `${archive}.part`;

  yield* run(['curl', '--fail', '--silent', '--show-error', '--location', '--output', draft, url]);

  const found = Crypto.createHash('sha256')
    .update(yield* files.readFile(draft))
    .digest('hex');

  if (found !== checksum) {
    yield* files.remove(draft);

    return yield* WrongChecksum.make({ url, expected: checksum, found });
  }

  yield* files.rename(draft, archive);
});

/** Fetches the release from postgresql.org, checks it against the published checksum and unpacks it. */
export const fetchSource = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  if (yield* files.exists(sourceRoot)) return;

  const archive = `${workRoot}/postgresql-${version}.tar.bz2`;
  const draft = `${sourceRoot}.part`;

  yield* files.makeDirectory(workRoot, { recursive: true });

  if (!(yield* files.exists(archive))) yield* download(archive);

  yield* files.remove(draft, { recursive: true, force: true });
  yield* files.makeDirectory(draft);
  yield* run(['tar', 'xjf', archive, '--strip-components=1', '-C', draft]);
  yield* files.rename(draft, sourceRoot);
});
