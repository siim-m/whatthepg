import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/.work/**'],
    // oxlint-disable-next-line landmines/no-flake-masking -- these start a real server, which takes long on a busy machine
    testTimeout: 60_000,
  },
});
