<img src="packages/site/static/logo.svg" alt="" width="76">

# What the PG?

Real Postgres compiled to WebAssembly. Run a query and trace it to the C line that decided its plan.

Start with a shop that assigns increasing order IDs. Ask for the first 33 recent orders by ID and
Postgres walks past almost the whole table. Ask for 34 and it switches indexes. You can step through
the comparisons that led to each choice, then change the query yourself.

Two more experiments look at what a decimal point does to an ID lookup and why the same customer can
appear on two pages. The [shop](packages/engine/sql/seed.sql) is fictional. Its data distribution,
statistics and settings explain where the plan changes. There’s nothing special about 34 in another
database.

## Build from a fresh clone

Use Docker, Bun 1.4 or newer and Node.js 22.18+ or 24+. On Windows use WSL. The first build
downloads the compiler image and the PostgreSQL source archive and uses several gigabytes of disk
space. Run these commands from the repository root.

```sh
bun install --frozen-lockfile
bun run release
```

This builds and tests the engine, regenerates the recordings, compares them with a native Postgres
build and checks the static site for **https://whatthepg.com/**. The output is
`packages/site/build/`. The command ends locally. It doesn’t upload anything or change DNS.

For a local development build, use `bun run reproduce` in place of `bun run release`, then
`bun run dev`. Once the engine and recordings are present, `bun run build` rebuilds just the site.
Builds without `SITE_URL` tell search engines to skip them. Access control is up to the host. Use
`SITE_URL=https://whatthepg.com/ bun run build` for a website-only change with up-to-date engine
artifacts.

### Serving the site

Serve the contents of the build directory over HTTPS. The host needs to serve `/limit.html` at
`/limit`, and likewise for the other pages. It must also serve `/limit/__data.json` as a file.
Redirect trailing slashes on page URLs to the version without the slash. Keep the root slash. Use
the included 404 page for missing files.

The site loads the Postgres engine and the database on demand. Keep the compressed `.gz` files, the
`_app` directory and the license files. Cache hashed assets for as long as you like. Revalidate HTML
and page data on updates. The database, source and recording URLs carry a version in the query
string, so include that string in the cache key.

## What runs where

Postgres runs inside a worker in the visitor’s tab. The editor can create tables, change data and
drop the sample tables. Its database is separate from the experiments. A reload clears it. Each
editor submission runs the script once and records the last statement. Replaying a write reads the
recording without repeating the write.

The small example on the home page comes from a verified recording. It works before the engine
downloads. The guided experiments run in the visitor’s browser and offer a recorded fallback if the
engine fails to start.

The compiler adds recording calls to the PostgreSQL build. The viewer can match some operations,
including comparisons, to a source line and the values involved. Other events identify only a block
of code. The log condenses loops and marks gaps. A highlighted location is sometimes the last known
line. Look for the `~` marker. Arbitrary SQL gets the steps the recorder captured. Only the guided
cases give a specific explanation for a decision after matching the evidence.

## Working on the project

- `packages/engine` builds PostgreSQL, instruments it, creates the shop and checks it against a
  native build. The SQL that fills the tables and the statistics sampler use fixed seeds.
- `packages/trace` decodes the event log. When comparing two recordings, check for condensed
  repeats, gaps and the end of the complete part of each log.
- `packages/site` builds the SvelteKit site. The replay and the short homepage example use the same
  recorded comparisons. The public routes live in `src/routes`. Earlier designs, including the
  eight-experiment article, have a separate route tree in `src/archive`.

Run `bun run check` for types, lint, formatting and unit tests. Run `bun run smoke` after a build
for desktop and phone browser tests in installed Chrome. Set `BROWSER=firefox` or `BROWSER=webkit`
to test those engines. Install their binaries from `packages/site` with
`bunx playwright install firefox webkit`.

Use `bun run share` after changing the logo, tagline or featured recording. It renders the icons and
link preview locally with Chrome. Rebuild the site to include them.

Use `bun run archive` followed by `bun run smoke:archive` to check the original article. The archive
has its own output directory. Rebuild the public site before running its browser tests.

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
