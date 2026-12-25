# Watch your query run through Postgres

An interactive article. PostgreSQL 19.0 runs in the browser tab, compiled from the unmodified
release to WebAssembly, and reports as it goes which functions and branches it runs and which
numbers it assigns and compares. The page draws from that log: which of the server's 1.3 million
lines of C a query runs, and the exact line where two nearly identical queries part ways.

You need Docker, Bun 1.4 and Node.js 22.18 or newer. On Windows, use WSL.

```sh
bun install
bun run reproduce   # everything from the source archive to the built site; needs Docker
bun run preview     # shows the built site at http://localhost:4173
```

The first run downloads close to 1 GB, most of it the compiler's image, and takes up about 4.5 GB of
disk.

`reproduce` runs the first four of these in order, with the tests before the build. Each can be
repeated alone once the ones above it have run. `share` and `explore` are extras:

| Command           | What it does                                                                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run engine`  | Fetches the release, checks its checksum, instruments and compiles it, creates the demo database                                                                                               |
| `bun run record`  | Runs every chapter's experiment under Node.js and keeps the results for the page to start from                                                                                                 |
| `bun run verify`  | Builds the same source natively with GCC. Compares gcov's line counts with the recorder's, then repeats every recorded statement on the same database files and compares the replies and plans |
| `bun run build`   | Builds the static site. It works from any folder of any web server. Link previews need the page's public address: `SITE_URL=https://example.com/folder/ bun run build`                         |
| `bun run share`   | Takes the picture for link previews, `static/share.jpg`, from the built site. Build again to include it                                                                                        |
| `bun run explore` | Compares two queries in the terminal: `bun run explore "SELECT 1" "SELECT 2" --in cost_index --paths`                                                                                          |

`bun run dev` serves the site while you work on it, and `bun run check` runs the types, lint, format
and tests. `bun run smoke` uses every figure of the built page in Chrome, or with `BROWSER=firefox`
or `webkit` in those. `smoke` and `share` use the Chrome that is installed on your machine. For the
other two browsers, run `bunx playwright install firefox webkit` in `packages/site` first.

## Publishing

Copy `packages/site/build` to any web server, into any folder. The address has to end in a slash, or
in a server that adds it. A visit downloads about 2 MB, and 9 MB more once the reader runs something
or comes to a figure that can, so pick a host without a monthly traffic limit. The data files are
asked for with a version that changes with their contents, so caches can keep them for good.

## How it fits together

- `packages/engine` builds and runs Postgres. `src/instrument` rewrites clang's intermediate code so
  that each place of interest calls the recorder in `c/trace.c`. `c/driver.c` includes upstream's
  `postgres.c` whole and hands it one query at a time. `c/probes.c` reads planner structs that
  numbers alone can't describe.
- `packages/trace` reads the recorder's log: calls, line counts, and where two runs part
  (`Fork.ts`). It knows nothing about Postgres' build or the page.
- `packages/site` is the article. Each chapter in `src/lib/chapters` has an experiment
  (`LimitCliff.ts`), a figure (`LimitFigure.svelte`) and its text (`LimitChapter.svelte`). The
  experiment runs unchanged under Node.js, to record what the page opens with, and in the visitor's
  browser.

## Things that are easy to break

- The random numbers that `ANALYZE` samples with are seeded (`WYQ_SEED`), so that every build gets
  the same statistics. The numbers in the article depend on them, and `Claims.test.ts` checks what
  the text says about them.
- Browsers give a worker about a megabyte of stack, most of it out of Postgres' sight, and running
  out of it ends the server. The recorder counts how deep calls go, and `c/driver.c` makes Postgres'
  own `check_stack_depth()` give up in time.
- The log leaves out repeats, and says where. Whatever reads it has to go by `Trace.repeats`, `gaps`
  and `completeUntil`, or it will find differences between runs that aren't there.
- Coverage counts follow physical lines, so the build blanks the `#line` directives that bison and
  flex leave in generated files.
- Emscripten's `munmap` writes shared mappings back through a file descriptor that may since belong
  to another file. `c/shims.c` turns POSIX shared memory off for that reason.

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
