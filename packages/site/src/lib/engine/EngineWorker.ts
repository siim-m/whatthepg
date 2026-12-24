import * as BrowserRuntime from '@effect/platform-browser/BrowserRuntime';
import * as BrowserWorkerRunner from '@effect/platform-browser/BrowserWorkerRunner';
import * as Layer from 'effect/Layer';
import { RpcServer } from 'effect/rpc';
import * as EngineHandlers from './EngineHandlers.ts';
import { EngineRpcs } from './EngineRpc.ts';
import * as Servers from './Servers.ts';

const main = RpcServer.layer(EngineRpcs).pipe(
  Layer.provide(EngineHandlers.layer),
  Layer.provide(Servers.layer),
  Layer.provide(RpcServer.layerProtocolWorkerRunner),
  Layer.provide(BrowserWorkerRunner.layer)
);

BrowserRuntime.runMain(Layer.launch(main));
