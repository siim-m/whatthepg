import { reports } from '#lib/data/Reports.server.ts';
import { summarize } from '#lib/tracer/Verification.ts';

export const load = () => {
  const { check, replay, address } = reports();

  return {
    verification: summarize(check, replay),
    address,
  };
};
