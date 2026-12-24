<script lang="ts">
  import type { Check } from '@wyq/engine/verify/LineCounts';
  import Chapter from '#lib/figures/Chapter.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import Prose from '#lib/figures/Prose.svelte';

  interface Props {
    readonly check: Check;
    /** Places in the code that report to the recorder. */
    readonly sites: number;
  }

  const { check, sites }: Props = $props();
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
      to WebAssembly. Not a line of it was changed, which is why the line numbers here link to the
      same line in the official repository.
    </p>
    <p>
      The recorder gets in between two steps of the compiler. For coverage reports, clang marks
      every stretch of code that runs as a unit. A script finds those marks in clang’s intermediate
      output and adds a call at each one, and also wherever a function starts or returns, a number
      is assigned or two numbers are compared. That makes {Format.count(sites)} places that report
      as they run. The log is what every figure on this page is drawn from. To keep it from filling
      your memory, it leaves out a call or a loop after 24 repeats, but it always keeps counting,
      and code that runs for the first time is always in it.
    </p>
    <h3>What is different from your server</h3>
    <p>
      One process does everything, so there are no parallel workers and there is no autovacuum.
      There is no JIT compiler, <code>shared_buffers</code> is 16 MB, and pointers have 32 bits.
      Everything takes longer than on your server, because it runs in a browser and takes notes.
      Compare the times with each other and not with yours. The plans, prices and page counts are
      what a stock server would give for the same data and settings.
    </p>
    <h3>A second opinion</h3>
    <p>
      To check the recorder, the same source is also built with a different compiler, GCC, and
      measured with GCC’s own coverage tool, gcov. Both builds ran the same queries, and their
      results were compared for each of the
      {Format.count(check[0]?.lines ?? 0)} lines of C that both can count.
    </p>
  </Prose>
  <div class="column-wide overflow-x-auto">
    <table class="tabular w-full min-w-[44rem] text-left text-[1.0625rem]">
      <thead class="text-label text-muted">
        <tr>
          <th class="pb-2 font-normal">Query</th>
          <th class="pb-2 pl-6 text-right font-normal">Lines that ran in both</th>
          <th class="pb-2 pl-6 text-right font-normal">In only one</th>
          <th class="pb-2 pl-6 text-right font-normal">Same count</th>
        </tr>
      </thead>
      <tbody>
        {#each check as { sql, lines, agreed, ran, sameCount } (sql)}
          <tr class="border-rule border-t align-baseline">
            <td class="py-2.5 font-mono text-[0.8125rem]">{sql}</td>
            <td class="py-2.5 pl-6 text-right font-bold">{Format.count(ran - (lines - agreed))}</td>
            <td class="py-2.5 pl-6 text-right">{Format.count(lines - agreed)}</td>
            <td class="py-2.5 pl-6 text-right">{Format.count(sameCount)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <Prose>
    <p>
      The lines that differ are where a 32-bit build does things its own way, such as when a list or
      a block of memory has to grow, and where the two tools disagree about which line a statement
      belongs to.
    </p>
    <p>
      You can redo all of it. <code>bun run reproduce</code> downloads the archive, checks its
      checksum, builds both versions, creates the database, records every figure and compares the
      two. It needs Docker and Bun, and takes a few minutes.
    </p>
  </Prose>
</Chapter>

<footer class="column border-rule text-label text-muted mt-20 border-t py-10">
  <p>
    PostgreSQL is copyright © 1996–2026 PostgreSQL Global Development Group and © 1994 The Regents
    of the University of California, and is used here under the
    <a
      class="underline underline-offset-4"
      href="postgresql-license.txt"
    >
      PostgreSQL License
    </a>. This page isn’t affiliated with the project.
  </p>
</footer>
