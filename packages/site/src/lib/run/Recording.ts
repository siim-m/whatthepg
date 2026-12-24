import * as Schema from 'effect/Schema';
import type { Parts } from './Run.ts';

const Entry = Schema.Struct({
  sql: Schema.String,
  milliseconds: Schema.Finite,
  plans: Schema.Array(Schema.String),
  reply: Schema.Int,
  counts: Schema.Int,
  words: Schema.Int,
});

const Header = Schema.fromJsonString(
  Schema.Struct({ siteCount: Schema.Int, runs: Schema.Array(Entry) })
);

const wordBytes = 4;

const encoder = new TextEncoder();

const decoder = new TextDecoder();

const alignedLength = (bytes: number): number => Math.ceil(bytes / wordBytes) * wordBytes;

const reachedSites = (counts: Uint32Array): Uint32Array => {
  const pairs: Array<number> = [];

  for (const [site, count] of counts.entries()) if (count > 0) pairs.push(site, count);

  return Uint32Array.from(pairs);
};

const bytesOf = (words: Uint32Array): Uint8Array =>
  new Uint8Array(words.buffer, words.byteOffset, words.byteLength);

/** Packs runs made when the site is built into one file. */
export const encode = (runs: ReadonlyArray<Omit<Parts, 'isLive' | 'boot'>>): Uint8Array => {
  const parts = runs.map((run) => ({ run, counts: reachedSites(run.counts) }));

  const header = encoder.encode(
    Schema.encodeSync(Header)({
      siteCount: runs[0]?.counts.length ?? 0,
      runs: parts.map(({ run, counts }) => ({
        sql: run.sql,
        milliseconds: run.milliseconds,
        plans: run.plans,
        reply: run.reply.length,
        counts: counts.length,
        words: run.words.length,
      })),
    })
  );

  const chunks = [
    bytesOf(Uint32Array.of(header.length)),
    header,
    ...parts.flatMap(({ run, counts }) => [run.reply, bytesOf(counts), bytesOf(run.words)]),
  ];

  const bytes = new Uint8Array(
    chunks.reduce((total, chunk) => total + alignedLength(chunk.length), 0)
  );

  let offset = 0;

  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += alignedLength(chunk.length);
  }

  return bytes;
};

/** Unpacks what `encode` packed. */
export const decode = (bytes: Uint8Array<ArrayBuffer>): ReadonlyArray<Parts> => {
  const headerLength = new Uint32Array(bytes.buffer, 0, 1)[0] ?? 0;

  const header = Schema.decodeSync(Header)(
    decoder.decode(bytes.subarray(wordBytes, wordBytes + headerLength))
  );

  let offset = wordBytes + alignedLength(headerLength);

  const wordsAt = (count: number): Uint32Array => {
    const words = new Uint32Array(bytes.buffer, offset, count);

    offset += count * wordBytes;

    return words;
  };

  return header.runs.map((run) => {
    const reply = bytes.subarray(offset, offset + run.reply);

    offset += alignedLength(run.reply);
    const pairs = wordsAt(run.counts);
    const counts = new Uint32Array(header.siteCount);

    for (let at = 0; at < pairs.length; at += 2) counts[pairs[at] ?? 0] = pairs[at + 1] ?? 0;

    return {
      sql: run.sql,
      milliseconds: run.milliseconds,
      plans: run.plans,
      isLive: false,
      boot: 0,
      reply,
      counts,
      words: wordsAt(run.words),
    };
  });
};
