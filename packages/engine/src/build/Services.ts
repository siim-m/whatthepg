import * as NodeServices from '@effect/platform-node/NodeServices';
import { Digest } from 'effect/crypto';
import { FetchHttpClient } from 'effect/http';
import * as Layer from 'effect/Layer';

/** Everything that preparing Postgres needs from the machine it runs on. */
export const services = Layer.mergeAll(
  NodeServices.layer,
  FetchHttpClient.layer,
  Digest.layerWebCrypto
);
