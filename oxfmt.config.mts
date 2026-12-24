import base from '@siim-m/config/oxfmt';

export default {
  ...base,
  ignorePatterns: [
    '**/.work/**',
    '**/dist/**',
    '**/.svelte-kit/**',
    '.reference/**',
    '.scratch/**',
  ],
};
