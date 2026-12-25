<script lang="ts">
  import type { Check } from '@wyq/engine/verify/LineCounts';
  import type { Replay } from '@wyq/engine/verify/Statements';
  import type { Snippet } from 'svelte';
  import Chapter from '#lib/figures/Chapter.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import Prose from '#lib/figures/Prose.svelte';

  interface Props {
    readonly check: Check;
    readonly replay: Replay;
    /** Places in the code that report to the recorder. */
    readonly sites: number;
  }

  const { check, replay, sites }: Props = $props();
</script>

<Chapter
  id="about"
  title="How this works, and how to check it"
>
  <Prose>
    <p>
      The Postgres on this page is version 19.0, compiled from the
      <a
        href="https://ftp.postgresql.org/pub/source/v19.0/"
        target="_blank"
        rel="noreferrer"
      >
        source archive on postgresql.org
      </a>
      to WebAssembly. None of its files were changed, so the line numbers here are those of the
      official repository, except in the few files that Postgres’ build generates, such as
      <code>scan.c</code> and <code>gram.c</code>. In place of a network connection, a C file of
      this page hands it one query at a time and collects the reply.
    </p>

    <h3>The recorder</h3>
    <p>
      For coverage reports, clang marks every stretch of code that runs as a unit. Between two steps
      of the compiler, a script finds those marks and adds a call to the recorder at each. It adds
      more where a function returns, where a number is assigned and where two numbers are compared.
      That makes {Format.count(sites)} places that report as they run. The map is made of the files
      they are in: the C files of the <code>postgres</code> program, with generated ones such as the
      parser, headers that have code in them, and PL/pgSQL. Headers that only declare things and
      files that only hold data are left out. How much is recorded depends on the code:
    </p>
    <dl class="my-5">
      {@render row('Most of the server', everything)}
      {@render row('Headers, and code that is generic or repeats a lot', linesOnly)}
      {@render row('Small helpers in headers, contrib modules, stemmers', nothing)}
    </dl>
    <p>
      The log leaves out repeats: a line or a call that one run of a function has come to 24 times,
      and calls of a function that has been logged 2,000 times. Close to 16&nbsp;MB it stops taking
      in anything but code that hasn’t run before. All of it still gets counted. Code that runs for
      the first time is in the log as long as there is room for it. If an error ends a call, the
      lines after it still count as run, up to the next branch, and the code that catches the error
      may not.
    </p>

    <h3>Where the numbers come from</h3>
    <p>
      The maps, the code with its values, the steps and the call counts are drawn from the
      recorder’s log and its counts. The prices of plans that lost are in the log too: the recorder
      reads them from the planner’s structs. The plan that won, its rows and its pages come from
      Postgres’ own <code>EXPLAIN</code>. Sizes and raw pages come from SQL. Times come from the
      browser’s clock, or from that of Node.js for what was measured when this page was built.
    </p>
    <p>
      Each query runs with the counters of
      <code>EXPLAIN (ANALYZE, BUFFERS, TIMING OFF)</code> switched on, so Postgres counts rows and
      pages for every step of the plan. The calls that do this are in the log too.
    </p>

    <h3>What is different from your server</h3>
    <dl class="my-5">
      {@render row('Processes', processes)}
      {@render row('Settings', settings)}
      {@render row('Build', build)}
      {@render row('Stack', stack)}
      {@render row('Random numbers', randomNumbers)}
      {@render row('Speed', speed)}
    </dl>

    <h3>Two checks</h3>
    <p>
      The same source is also built with another compiler, GCC, as an ordinary 64-bit program, and
      measured with gcov, GCC’s own coverage tool. Both builds ran the queries below, and what they
      counted was compared for each of the {Format.count(check[0]?.lines ?? 0)} lines that both can
      count, headers aside.
    </p>
  </Prose>
  <div class="column-wide">
    <table class="tabular block w-full text-left text-[1.0625rem] md:table">
      <thead class="text-label text-muted hidden md:table-header-group">
        <tr>
          <th class="pb-2 font-normal">Query</th>
          <th class="pb-2 pl-6 text-right font-normal">Lines that ran in both</th>
          <th class="pb-2 pl-6 text-right font-normal">In only one</th>
          <th class="pb-2 pl-6 text-right font-normal">Same count</th>
        </tr>
      </thead>
      <tbody class="block md:table-row-group">
        {#each check as { sql, lines, agreed, ran, sameCount } (sql)}
          <tr class="border-rule block border-t py-3.5 align-baseline md:table-row">
            <td class="block pb-1 font-mono text-[0.8125rem] md:table-cell md:py-2.5">{sql}</td>
            {@render number('Lines that ran in both', ran - (lines - agreed))}
            {@render number('In only one', lines - agreed)}
            {@render number('Same count', sameCount)}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <Prose>
    <p>There are five reasons for the differences:</p>
    <ul class="mt-3 mb-5 list-disc space-y-1.5 pl-5">
      <li>
        Pointers have another size, so lists, hash tables and blocks of memory fill up differently.
        The 32-bit build also has to lock a buffer’s header to read the page’s log position.
      </li>
      <li>
        For the checksums in the write-ahead log, the GCC build uses an instruction of the processor
        that WebAssembly doesn’t have.
      </li>
      <li>
        A browser has little stack, and keeps most of it where Postgres can’t measure it. So this
        page’s C file resets where Postgres thinks the stack starts, each time Postgres checks how
        deep it is. The GCC build leaves that out.
      </li>
      <li>
        gcov adds up every piece of code on a line, and the recorder takes the count of the first.
      </li>
      <li>
        The two disagree about the line that some code belongs to, such as a <code>case</code>, a
        brace, a shared <code>return</code> or a condition that spans several lines.
      </li>
    </ul>
    <p>
      The GCC build also opened the database that this page ships, and repeated all
      {Format.count(replay.statements)} statements behind the figures.
      {replay.sameReplies === replay.statements
        ? 'Every reply was the same, byte for byte.'
        : `${Format.count(replay.sameReplies)} replies were the same, byte for byte.`}
      Of {Format.count(replay.plans)} plans,
      {replay.samePlans === replay.plans ? 'all' : Format.count(replay.samePlans)} came out with the
      same costs, rows and pages. Only the hash tables take more memory there, because pointers have
      64 bits.
    </p>

    <h3>Do it yourself</h3>
    <p>
      Everything is in
      <a
        href="https://github.com/siim-m/watch-your-query"
        target="_blank"
        rel="noreferrer"
      >
        this page’s repository
      </a>. After <code>bun install</code>, <code>bun run reproduce</code> downloads the archive,
      checks its checksum, makes both builds, creates the database, records every figure, does both
      checks and builds the site. It needs Docker, Bun and Node.js, and takes several minutes on a
      fast machine.
    </p>
  </Prose>
</Chapter>

{#snippet row(name: string, description: Snippet)}
  <div class="border-rule grid gap-x-6 border-t py-2.5 sm:grid-cols-[13rem_1fr]">
    <dt class="font-bold">{name}</dt>
    <dd>{@render description()}</dd>
  </div>
{/snippet}

{#snippet everything()}
  Functions, branches, and the numbers that are assigned, compared and returned.
{/snippet}

{#snippet linesOnly()}
  Functions, branches and what is returned. This goes, among others, for memory, lists, hashing,
  locks, files, the write-ahead log, text, numeric arithmetic, dates, JSON, encodings, regular
  expressions, the lexer and the grammar, and for every file whose name ends in <code>scan.c</code>,
  such as <code>nodeSeqscan.c</code>.
{/snippet}

{#snippet nothing()}
  Nothing. The helpers are the inline functions that have no branches, and the stemmers belong to
  full-text search.
{/snippet}

{#snippet processes()}
  One, in single-user mode. There are no parallel workers, no autovacuum and no other background
  processes.
{/snippet}

{#snippet settings()}
  <code>shared_buffers</code> is 16&nbsp;MB and <code>io_method</code> is <code>sync</code>.
  <code>fsync</code> and <code>full_page_writes</code> are off. A statement is stopped after about
  20 seconds.
{/snippet}

{#snippet build()}
  Pointers have 32 bits. Shared memory, semaphores, timers and the loading of libraries, which a
  browser doesn’t have or does differently, come from a C file of this page. ICU, LLVM, lz4 and the
  other optional libraries are left out. Text sorts by its bytes, as in the C locale, and long
  values are compressed with pglz. Since version 19, a server built with lz4 uses that by default.
{/snippet}

{#snippet stack()}
  A browser gives Postgres less of it than a server does. Deeply nested expressions and recursive
  functions fail sooner, and raising <code>max_stack_depth</code> doesn’t help.
{/snippet}

{#snippet randomNumbers()}
  They start from a fixed seed, so that <code>ANALYZE</code> samples the same rows for everyone.
  <code>gen_random_uuid()</code> repeats too.
{/snippet}

{#snippet speed()}
  Everything takes longer, because it runs in a browser, and most runs take notes as well. The
  recorder is off for the times in “One decimal point”, in the chapter on <code>LIMIT</code> and in
  the one on the twelfth table. Compare the times in a figure with each other and not with yours.
{/snippet}

{#snippet number(label: string, value: number)}
  <td class="flex justify-between md:table-cell md:py-2.5 md:pl-6 md:text-right">
    <span class="text-label text-muted md:hidden">{label}</span>
    {Format.count(value)}
  </td>
{/snippet}

<footer class="column border-rule text-label text-muted mt-20 border-t py-10">
  <p>
    PostgreSQL is copyright © 1996–2026 PostgreSQL Global Development Group and © 1994 The Regents
    of the University of California, and is used here under the
    <a
      class="underline underline-offset-4"
      href="postgresql-license.txt"
    >
      PostgreSQL License
    </a>. The other software in this page and its typefaces have
    <a
      class="underline underline-offset-4"
      href="third-party-licenses.txt"
    >
      their own licenses
    </a>.
  </p>
  <p class="mt-4">
    Postgres, PostgreSQL and the Slonik Logo are trademarks or registered trademarks of the
    PostgreSQL Community Association of Canada, and used with their permission. This page isn’t
    affiliated with the project.
  </p>
</footer>
