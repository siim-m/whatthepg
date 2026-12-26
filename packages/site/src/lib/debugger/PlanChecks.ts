import type { CostTest, Decision } from './LimitEvidence.ts';

export interface Check {
  readonly test: CostTest;
  readonly label: string;
  readonly title: string;
  readonly text: string;
  readonly detail: string;
}

/** Keep the questions in the order Postgres asked them, including its check of the first row's cost. */
export const planChecks = (decision: Decision): readonly Check[] => {
  const { margin, reverse, startup, final } = decision;

  const checks: Check[] = [
    {
      test: margin,
      label: 'Compare the costs',
      title: 'Does the ID search cost over 1% more?',
      text: margin.passed
        ? 'Yes. Postgres expects the date search to cost less overall. It still needs to check which search can return a row sooner.'
        : 'No. Postgres expects to find enough matches quickly in ID order. Now it checks the cost of searching by date.',
      detail:
        'These are estimates. Postgres compares the ID cost on the left with the date cost plus 1% on the right.',
    },
  ];

  if (reverse)
    checks.push({
      test: reverse,
      label: 'Check the date plan',
      title: 'Does the date search cost over 1% more?',
      text: reverse.passed
        ? 'Yes. Finding orders by date and sorting them looks more expensive. Could it still return the first row sooner?'
        : 'No. The estimated costs are close enough for Postgres to consider the two plans tied on total cost.',
      detail:
        'Postgres has swapped the two numbers. The ID search now gets the 1% margin on the right.',
    });

  if (startup && margin.passed)
    checks.push({
      test: startup,
      label: 'Time to the first row',
      title: 'Does the date search cost more to start?',
      text: startup.passed
        ? 'Yes. It has to sort the orders first. One plan starts sooner, the other costs less overall. Postgres keeps both.'
        : 'No. The date search also looks competitive for the first row.',
      detail:
        'The startup cost estimates the work before a plan can return its first row. This check also allows a 1% margin.',
    });

  if (startup && !margin.passed)
    checks.push({
      test: startup,
      label: 'Time to the first row',
      title: 'Does the ID search cost more to start?',
      text: startup.passed
        ? 'Yes. The date search might return a row sooner, so Postgres can keep it in consideration.'
        : 'No. The ID search can return a row as soon as it finds a match. The date search has to sort its matches first.',
      detail:
        'Postgres compares the work before each plan can return its first row, allowing a 1% margin.',
    });

  if (final)
    checks.push({
      test: final,
      label: 'Choose the plan',
      title: 'Does the date search cost less overall?',
      text: final.passed
        ? 'Yes. Postgres chooses the date index and sorts the matching orders by ID.'
        : 'No. Postgres still has to weigh the ID search against the date search.',
      detail:
        'Here the date plan is on the left. Both numbers are total cost estimates, with no extra margin.',
    });

  return checks.toSorted((a, b) => a.test.event - b.test.event);
};
