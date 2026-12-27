import * as BrowserWorker from '@effect/platform-browser/BrowserWorker';
import * as Context from 'effect/Context';
import * as Layer from 'effect/Layer';
import { RpcClient } from 'effect/rpc';
import type * as RpcClientError from 'effect/rpc/RpcClientError';
import { EngineRpcs } from './EngineRpc.ts';

/** The page's line to the servers in the worker. */
export class Engine extends Context.Service<
  Engine,
  RpcClient.FromGroup<typeof EngineRpcs, RpcClientError.RpcClientError>
>()('@whatthepg/site/lib/engine/Engine') {}

/** Starts a worker for the servers, and hands it out so that it can be ended in the middle of a query. */
export const layer = (onWorker: (worker: Worker) => void) =>
  Layer.effect(Engine, RpcClient.make(EngineRpcs)).pipe(
    Layer.provide(RpcClient.layerProtocolWorker({ size: 1, concurrency: 64 })),
    Layer.provide(
      BrowserWorker.layer(() => {
        // SYNC: Vite bundles the worker only from this literal `new Worker(new URL(...))`; its name tells it where the site's files are.
        const worker = new Worker(new URL('./EngineWorker.ts', import.meta.url), {
          type: 'module',
          name: new URL('.', document.baseURI).href,
        });

        onWorker(worker);

        return worker;
      })
    )
  );
