import { defineConfig } from 'vitest/config';

const patience = 120_000;

export default defineConfig({
  test: {
    include: [
      process.env['VITE_COMPARE'] === '1'
        ? 'packages/site/smoke/Archive.test.ts'
        : 'packages/site/smoke/Page.test.ts',
    ],
    fileParallelism: false,
    // Each step waits for what it is about, and a query on a slow machine can take that long.
    // oxlint-disable-next-line landmines/no-flake-masking -- these drive a browser, not a function
    testTimeout: patience,
    // oxlint-disable-next-line landmines/no-flake-masking -- this starts a server and a browser
    hookTimeout: patience,
  },
});
