import { reports as readReports } from '#lib/data/Reports.server.ts';
import { summarize } from '#lib/debugger/Verification.ts';

export const load = () => {
  const { check, replay } = readReports();

  return { verification: summarize(check, replay) };
};
