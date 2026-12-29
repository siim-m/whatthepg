<img src="packages/site/static/logo.svg" alt="" width="76">

# What the PG?

Real Postgres compiled to WebAssembly. Run a query and trace it to the C line that decided its plan.

Four interactive stories walk through surprising PostgreSQL behaviors — a prepared statement that
slows down on its 6th run, `LIMIT 33` vs `LIMIT 34`, repeating rows across `OFFSET` pages, and
adding a redundant `WHERE` condition that makes a join 50× slower. Each story opens straight into
the SQL Tracer (`/trace`), where you can compare two queries, see every C branch where Postgres
split, or write your own SQL on a fresh database. The [shop](packages/engine/sql/seed.sql) is
fictional; its data distribution, statistics and settings explain where each plan changes.

## How it works

The build adds a recording call to every branch, assignment, comparison and return in Postgres’ C
code, then compiles it to WebAssembly. A query run in that Postgres leaves a log of everything it
did, and comparing two logs shows where they parted ways.

- [packages/engine](packages/engine) builds that Postgres, starting from
  [Build.ts](packages/engine/src/build/Build.ts), and checks it against one built the usual way.
- [packages/trace](packages/trace) reads the logs: calls, values, plans, and where two runs split.
- [packages/site](packages/site) is the website, with its stories and the SQL Tracer.
- [packages/infra](packages/infra) puts it online.

`bun run explore 'SELECT 1' 'SELECT 1 LIMIT 1'` compares two queries in the terminal.

## Build from a fresh clone

You need Docker, Bun and Node.js 24 or newer.

```sh
bun install
bun run release
```

The site ends up in `packages/site/build`. To work on it, run `bun run reproduce` once and then
`bun run dev`. `bun run engine:fetch` gets a ready-made engine through the
[GitHub CLI](https://cli.github.com/) if you’d rather not build one.

The icons and link preview are committed. After changing the logo, tagline or featured recording,
remake them with `bun run share`.

## Similar work

- [SELECT 1 Touches 5,583 Lines of Postgres Source Code](https://narekg.me/blog/2025/11/pg-select-1-lines/)
  asks the same question of one query, with a debugger, and does the same to SQLite.
- [PGSimCity](https://github.com/NikolayS/PGSimCity) shows far more of a running server than this
  page does, as a model of it.
- [Following a Select Statement Through Postgres Internals](https://patshaughnessy.net/2014/10/13/following-a-select-statement-through-postgres-internals)
  tells the story of one query, function by function.
- [The Internals of PostgreSQL](https://www.interdb.jp/pg/) goes much deeper than any of these.
- [PGlite](https://pglite.dev/) is the Postgres to use in a browser. The one here is built to be
  recorded, from files that are exactly those of the release.

## Licenses

The code written for this page is under the [MIT License](LICENSE).

PostgreSQL, which the build downloads and the page contains, is distributed under the
[PostgreSQL License](packages/site/static/postgresql-license.txt). The licenses of the other
software in the built page, and of its typefaces, are in
[third-party-licenses.txt](packages/site/static/third-party-licenses.txt).
