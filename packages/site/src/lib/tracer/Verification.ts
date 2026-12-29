import type { Check } from '@whatthepg/engine/verify/LineCounts';
import type { Replay } from '@whatthepg/engine/verify/Statements';

export const summarize = (checks: Check, replay: Replay) => {
  const seen = checks.reduce((sum, c) => sum + c.ran, 0);
  const disagreements = checks.reduce((sum, c) => sum + c.lines - c.agreed, 0);

  return {
    queries: checks.length,
    seen,
    agreed: seen - disagreements,
    counts: checks.reduce((sum, c) => sum + c.sameCount, 0),
    replay,
  };
};

export type Verification = ReturnType<typeof summarize>;

export type Topic = 'intro' | 'graph' | 'time';
