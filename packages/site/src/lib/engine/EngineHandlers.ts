import * as Effect from 'effect/Effect';
import * as Stream from 'effect/Stream';
import { EngineRpcs } from './EngineRpc.ts';
import { Servers } from './Servers.ts';

/** Answers the page from the servers that run in this worker. */
export const layer = EngineRpcs.toLayer(
  Effect.gen(function* () {
    const servers = yield* Servers;

    return EngineRpcs.of({
      Watch: () => Stream.takeUntil(servers.status, ({ _tag }) => _tag !== 'Downloading'),
      Run: ({ session, sql, isRecorded, warmUps }) =>
        servers.run(session, sql, isRecorded, warmUps),
      Split: ({ session, script }) => servers.split(session, script),
      Close: ({ name }) => servers.close(name),
    });
  })
);
