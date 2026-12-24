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

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      preprocess: vitePreprocess(),
      adapter: adapter(),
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
