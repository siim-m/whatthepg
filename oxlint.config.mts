import base from '@siim-m/config/oxlint';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [base],
  ignorePatterns: [
    '**/node_modules/**',
    '**/.work/**',
    '**/dist/**',
    '**/.svelte-kit/**',
    'packages/site/build/**',
    '.reference/**',
    '.scratch/**',
  ],
});
