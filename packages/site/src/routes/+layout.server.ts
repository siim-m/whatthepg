import { reports } from '#lib/data/Reports.server.ts';
import { summarize } from '#lib/debugger/Verification.ts';
import { sampleOf } from '#lib/limit/Model.ts';

export const load = () => {
  const { check, replay, summary, address } = reports();

  return {
    verification: summarize(check, replay),
    shop: sampleOf(summary.limit),
    address,
    lookup: summary.lookup,
  };
};
