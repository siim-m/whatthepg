import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

// WARNING: Emscripten's code names its .wasm file, which Vite would copy beside the packed one that the worker fetches.
const leaveOutUnpackedWasm = (): Plugin => ({
  name: 'leave-out-unpacked-wasm',
  enforce: 'pre',
  transform: {
    filter: { id: /postgres\.mjs$/u },
    handler: (code) =>
      code.replace(/new URL\(["']postgres\.wasm["'],\s*import\.meta\.url\)\.href/u, '""'),
  },
});

/** SYNC: Download.ts puts this behind the address of every file in these folders, whose names stay the same. */
const dataVersion = (): string => {
  const hash = createHash('sha256');

  for (const folder of ['atlas', 'engine', 'recordings']) {
    const root = new URL(`static/${folder}/`, import.meta.url);

    if (!existsSync(root)) continue;

    for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' }).toSorted()) {
      if (/\.(?:gz|json)$/u.test(file)) hash.update(file).update(readFileSync(new URL(file, root)));
    }
  }

  return hash.digest('hex').slice(0, 12);
};

const archive = process.env['VITE_COMPARE'] === '1';

export default defineConfig({
  define: { DATA_VERSION: JSON.stringify(dataVersion()) },
  plugins: [
    tailwindcss(),
    sveltekit({
      preprocess: vitePreprocess(),
      files: { routes: archive ? 'src/archive' : 'src/routes' },
      adapter: adapter({ pages: archive ? 'build-archive' : 'build' }),
      paths: { relative: true },
      compilerOptions: { experimental: { async: true } },
    }),
  ],
  worker: { format: 'es', plugins: () => [leaveOutUnpackedWasm()] },
  // WARNING: the dev server reloads the page the first time it meets a dependency it has not optimized.
  optimizeDeps: {
    include: [
      '@effect/platform-browser/BrowserRuntime',
      '@effect/platform-browser/BrowserWorker',
      '@effect/platform-browser/BrowserWorkerRunner',
      'effect/Cache',
      'effect/ManagedRuntime',
      'effect/SubscriptionRef',
      'effect/rpc',
      'effect/workers/Transferable',
    ],
  },
});
