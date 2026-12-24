-- The shop that every query on the site runs against. `random()` repeats because of `setseed`.
SELECT setseed(0.42);

CREATE TABLE users (
  id integer PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  country text NOT NULL,
  city text NOT NULL,
  joined_at timestamptz NOT NULL
);

INSERT INTO users
SELECT
  i,
  first.name || ' ' || last.name,
  lower(first.name) || '.' || lower(last.name) || i || '@example.com',
  place.country,
  place.city,
  timestamptz '2020-01-01 00:00+00' + i * interval '4 hours'
FROM generate_series(1, 10000) AS i
CROSS JOIN LATERAL (
  SELECT (ARRAY['Ada', 'Alan', 'Barbara', 'Dennis', 'Edgar', 'Grace', 'Ken', 'Leslie', 'Margaret', 'Michael'])[1 + (i * 7) % 10] AS name
) AS first
CROSS JOIN LATERAL (
  SELECT (ARRAY['Lovelace', 'Turing', 'Liskov', 'Ritchie', 'Codd', 'Hopper', 'Thompson', 'Lamport', 'Hamilton', 'Stonebraker'])[1 + (i / 10) % 10] AS name
) AS last
CROSS JOIN LATERAL (SELECT random() + i * 0 AS r OFFSET 0) AS dice
CROSS JOIN LATERAL (
  SELECT country, city FROM (VALUES
    (0.30, 'United States', 'New York'), (0.50, 'United States', 'San Francisco'),
    (0.62, 'United Kingdom', 'London'), (0.72, 'Germany', 'Berlin'),
    (0.80, 'France', 'Paris'), (0.87, 'Japan', 'Tokyo'),
    (0.93, 'Canada', 'Toronto'), (0.97, 'Netherlands', 'Amsterdam'),
    (0.99, 'Estonia', 'Tallinn'), (1.01, 'Iceland', 'Reykjavik')
  ) AS places (upto, country, city) WHERE dice.r < upto ORDER BY upto LIMIT 1
) AS place;

CREATE TABLE orders (
  id integer PRIMARY KEY,
  user_id integer NOT NULL,
  status text NOT NULL,
  total numeric(10, 2) NOT NULL,
  placed_at timestamptz NOT NULL
);

INSERT INTO orders
SELECT
  i,
  1 + floor(10000 * power(random(), 2))::integer,
  CASE WHEN dice.r < 0.90 THEN 'delivered' WHEN dice.r < 0.96 THEN 'shipped' WHEN dice.r < 0.99 THEN 'pending' WHEN dice.r < 0.999 THEN 'returned' ELSE 'lost' END,
  round((5 + 200 * power(random(), 3))::numeric, 2),
  timestamptz '2024-01-01 00:00+00' + i * interval '9 minutes'
FROM generate_series(1, 100000) AS i
CROSS JOIN LATERAL (SELECT random() + i * 0 AS r OFFSET 0) AS dice;

CREATE INDEX orders_user_id_idx ON orders (user_id);

CREATE INDEX orders_status_idx ON orders (status);

CREATE INDEX orders_placed_at_idx ON orders (placed_at);

CREATE EXTENSION pageinspect;

VACUUM (FREEZE, ANALYZE);

CHECKPOINT;

