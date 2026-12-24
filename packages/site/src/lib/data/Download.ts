import * as Effect from 'effect/Effect';
import * as Schema from 'effect/Schema';

export class DownloadFailed extends Schema.TaggedError<
  DownloadFailed,
  { readonly brand: unique symbol }
>()('DownloadFailed', { path: Schema.String, cause: Schema.Defect() }) {}

/** Called as bytes arrive, with how many came since the last call. */
export type OnBytes = (count: number) => void;

const readAll = async (response: Response, onBytes: OnBytes): Promise<Uint8Array<ArrayBuffer>> => {
  if (!response.ok) throw new Error(`The server answered ${response.status}`);

  const parts: Array<Uint8Array> = [];
  const reader = response.body?.getReader();
  let length = 0;

  for (;;) {
    const part = await reader?.read();

    if (part?.value === undefined) break;

    parts.push(part.value);
    length += part.value.length;
    onBytes(part.value.length);
  }

  const bytes = new Uint8Array(length);
  let offset = 0;

  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }

  return bytes;
};

const isGzip = (bytes: Uint8Array): boolean => bytes[0] === 0x1f && bytes[1] === 0x8b;

// WARNING: some web servers unpack `.gz` files on the way out, so the bytes decide whether to unpack.
const unpack = async (bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> =>
  isGzip(bytes)
    ? new Uint8Array(
        await new Response(
          new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
        ).arrayBuffer()
      )
    : bytes;

/** Fetches a gzipped file that the site was built with, and unpacks it. */
export const download = Effect.fn('download')((path: string, onBytes: OnBytes = () => undefined) =>
  Effect.tryPromise({
    try: async (signal) => unpack(await readAll(await fetch(path, { signal }), onBytes)),
    catch: (cause) => DownloadFailed.make({ path, cause }),
  })
);
