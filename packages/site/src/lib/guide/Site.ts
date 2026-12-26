export const brand = 'What the PG?';

export const tagline =
  'Real Postgres compiled to WebAssembly. Run a query and trace it to the C line that decided its plan.';

export const pages = ['', 'limit', 'lookup', 'pagination', 'sql', 'how-it-works'] as const;

export type Page = (typeof pages)[number];
