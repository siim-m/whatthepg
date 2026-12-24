/** Queries that the check against gcov runs, each in a new server that ran it twice before. */
export const queries: ReadonlyArray<string> = [
  'SELECT * FROM orders WHERE id = 42',
  'SELECT * FROM orders WHERE id = 42.0',
  "SELECT u.name, sum(o.total) FROM users u JOIN orders o ON o.user_id = u.id WHERE u.city = 'Tallinn' GROUP BY u.name ORDER BY 2 DESC LIMIT 5",
  "UPDATE orders SET status = 'returned' WHERE id = 7",
];

/** How often a query runs before the recorded time, so that caches are warm on both sides. */
export const warmUps = 2;
