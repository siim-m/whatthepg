import { fileURLToPath } from 'node:url';
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Alchemy from 'alchemy';
import * as Effect from 'effect/Effect';

// WARNING: a build made here would be one that no test has seen, so this only uploads the one that CI tested.
export default Alchemy.Stack(
  'whatthepg',
  { providers: Cloudflare.providers(), state: Cloudflare.state() },
  Effect.gen(function* () {
    const site = yield* Cloudflare.Worker('Site', {
      name: 'whatthepg',
      assets: {
        directory: fileURLToPath(new URL('../site/build', import.meta.url)),
        htmlHandling: 'drop-trailing-slash',
        notFoundHandling: '404-page',
      },
      domain: 'whatthepg.com',
      workersDev: false,
    });

    return { url: site.url };
  })
);
