import type { Configuration } from 'lint-staged';

// WARNING: these tasks run one after another in this order, since `bun run lint:staged` passes --concurrent false.
const code = '{js,jsx,mjs,cjs,ts,tsx,mts,cts,svelte}';

export default {
  [`*.${code}`]: 'oxlint --type-aware --fix --no-error-on-unmatched-pattern',
  '*': 'oxfmt --write --no-error-on-unmatched-pattern',
} satisfies Configuration;
