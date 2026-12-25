<!-- @component What Postgres said to a query, in a line: its first rows, or the error. -->
<script lang="ts">
  import type { Notice, ResultSet } from '@wyq/trace/Wire';
  import * as Format from '#lib/figures/Format.ts';
  import type { Outcome } from './Shop.svelte.ts';

  interface Props {
    readonly outcome: Outcome;
    /** Shows the whole reply. */
    readonly onOpen: () => void;
  }

  const { outcome, onOpen }: Props = $props();

  const shownRows = 20;
  const shownNotices = 2;
  const shownLetters = 60;
  const longError = 240;
  const pagesPatience = 19_000;

  const reply = $derived(outcome.run.reply);
  const result = $derived(reply.results.at(-1));
  const hasMoreNotices = $derived(reply.notices.length > shownNotices);

  const textOf = ({ rows, copied }: ResultSet): string =>
    [
      ...rows.slice(0, shownRows).map((row) => row.map((cell) => cell ?? 'NULL').join(', ')),
      ...copied.slice(0, shownRows),
    ].join('; ');

  const isTable = ({ columns, copied }: ResultSet): boolean =>
    columns.length > 0 || copied.length > 0;

  const fitsInLine = (shown: ResultSet): boolean =>
    shown.rowCount === 0 ||
    (shown.rowCount === 1 && shown.columns.length <= 1 && textOf(shown).length <= shownLetters);

  const wordsOf = ({ message, detail, hint }: Notice): string =>
    [detail, hint].reduce<string>(
      (text, more) =>
        more === undefined ? text : `${text}${/[.?!:]$/u.test(text) ? '' : '.'} ${more}`,
      message
    );

  const advice = $derived.by(() => {
    if (reply.error === undefined) return undefined;

    if (/^\s*\\/u.test(outcome.run.sql))
      return 'Commands with a backslash belong to psql, which isn’t here. The tables are users and orders.';

    // SYNC: this is the code for a query that ran into `statement_timeout`, which Postgres.ts sets to 20 seconds.
    return reply.error.code === '57014' && outcome.run.milliseconds > pagesPatience
      ? 'This page stops a statement after about 20 seconds. SET statement_timeout = 0 lifts that.'
      : undefined;
  });

  const whyUnrecorded = $derived.by(() => {
    if (outcome.stoppedAt !== undefined)
      return 'Only the last statement is recorded, so there is nothing on the map.';

    return outcome.run.trace.eventCount === 0
      ? 'It failed while warming the caches, so it was never recorded.'
      : undefined;
  });
</script>

{#snippet opener(words: string)}
  <button
    type="button"
    class="decoration-quiet hover:decoration-ink shrink-0 underline underline-offset-4 pointer-coarse:min-h-11"
    onclick={onOpen}
  >
    {words}
  </button>
{/snippet}

{#each reply.notices.slice(0, shownNotices) as notice, index (index)}
  <p class="text-label line-clamp-2 wrap-anywhere">{notice.severity}: {wordsOf(notice)}</p>
{/each}
{#if reply.error !== undefined}
  <p class="text-label text-orange-deep line-clamp-4 font-semibold wrap-anywhere">
    {#if outcome.stoppedAt !== undefined}
      Statement {outcome.stoppedAt + 1} of {outcome.statements} failed.
    {/if}
    {reply.error.severity}: {wordsOf(reply.error)}
  </p>
  {#if wordsOf(reply.error).length > longError}
    <p class="text-label">{@render opener('See all of it')}</p>
  {/if}
  {#each [advice, whyUnrecorded].filter((line) => line !== undefined) as line (line)}
    <p class="text-label text-muted">{line}</p>
  {/each}
{:else if result !== undefined}
  <div class="text-label flex items-baseline gap-x-4">
    {#if isTable(result)}
      <p class="truncate">
        {Format.plural(result.rowCount, 'row', 'rows')}{#if result.rowCount > 0}
          :
          <span class="font-mono text-[0.8125rem]">{textOf(result)}</span>
        {/if}
      </p>
      {#if hasMoreNotices || !fitsInLine(result)}
        {@render opener(result.columns.length > 0 ? 'See as a table' : 'See the lines')}
      {/if}
    {:else}
      <p class="font-mono">{result.tag}</p>
      {#if hasMoreNotices}
        {@render opener(`See all ${Format.count(reply.notices.length)} notices`)}
      {/if}
    {/if}
  </div>
{/if}
