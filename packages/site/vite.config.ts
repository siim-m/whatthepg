import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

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
  worker: { format: 'es' },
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
