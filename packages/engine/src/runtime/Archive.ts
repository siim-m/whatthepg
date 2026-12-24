import * as Effect from 'effect/Effect';
import * as Tar from 'effect/encoding/Tar';
import * as Stream from 'effect/Stream';
import type { File } from './Postgres.ts';

/** Reads the files and folders of a tar archive, with their paths rooted at `/`. */
export const read = (archive: Uint8Array): Effect.Effect<ReadonlyArray<File>, Tar.TarError> =>
  Stream.make(archive).pipe(
    Stream.pipeThroughChannel(Tar.decode()),
    Stream.mapEffect(({ header, body }) =>
      Effect.map(Stream.mkUint8Array(body), (data): File => ({
        path: `/${header.path.replace(/\/$/u, '')}`,
        mode: header.mode,
        data: header.type === 'Directory' ? undefined : data,
      }))
    ),
    Stream.runCollect
  );
