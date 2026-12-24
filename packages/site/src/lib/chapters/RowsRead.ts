import * as Look from '#lib/run/Look.ts';
import type { Run } from '#lib/run/Run.ts';

/** Rows that the run's first scan read, whether it kept them or not. */
export const rowsRead = (run: Run): number => {
  const scan = Look.scans(run)[0];

  return (scan?.['Actual Rows'] ?? 0) + (scan?.['Rows Removed by Filter'] ?? 0);
};
