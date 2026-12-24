<!-- @component What Postgres said to a query, in a line: its first rows, or the error. -->
<script lang="ts">
  import type { Notice, ResultSet } from '@wyq/trace/Wire';
  import * as Format from '#lib/figures/Format.ts';
  import type { Outcome } from './Shop.svelte.ts';

  const { outcome }: { readonly outcome: Outcome } = $props();

  const shownRows = 20;

  const reply = $derived(outcome.run.reply);
  const result = $derived(reply.results.at(-1));

  const rowsOf = ({ rows, copied }: ResultSet): string =>
    [
      ...rows.slice(0, shownRows).map((row) => row.map((cell) => cell ?? 'NULL').join(', ')),
      ...copied.slice(0, shownRows),
    ].join('; ');

  const isTable = ({ columns, copied }: ResultSet): boolean =>
    columns.length > 0 || copied.length > 0;

  const wordsOf = ({ message, detail, hint }: Notice): string =>
    [detail, hint].reduce<string>(
      (text, more) =>
        more === undefined ? text : `${text}${/[.?!:]$/u.test(text) ? '' : '.'} ${more}`,
      message
    );
</script>

{#each reply.notices as notice, index (index)}
  <p class="text-label">{notice.severity}: {wordsOf(notice)}</p>
{/each}
{#if reply.error !== undefined}
  <p class="text-label text-orange-deep font-semibold wrap-anywhere">
    {#if outcome.stoppedAt !== undefined}
      Statement {outcome.stoppedAt + 1} of {outcome.statements} failed.
    {/if}
    {reply.error.severity}: {wordsOf(reply.error)}
  </p>
{:else if result !== undefined && isTable(result)}
  <p class="text-label truncate">
    {Format.plural(result.rowCount, 'row', 'rows')}{#if result.rowCount > 0}
      :
      <span class="font-mono text-[0.8125rem]">{rowsOf(result)}</span>
    {/if}
  </p>
{:else if result !== undefined}
  <p class="text-label font-mono">{result.tag}</p>
{/if}
