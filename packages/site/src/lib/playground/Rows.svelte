<!-- @component What a statement gave back: its notices, and its rows or the error and where in Postgres it was raised. -->
<script lang="ts">
  import * as Format from '#lib/figures/Format.ts';
  import { adviceFor } from '#lib/run/Advice.ts';
  import type { Run } from '#lib/run/Run.ts';
  import { cellOf } from './Cell.ts';
  import Problem from './Problem.svelte';

  interface Props {
    readonly run: Run;
    /** Whether to show all that was kept, and leave the scrolling to what it is in. */
    readonly isWhole?: boolean;
  }

  const { run, isWhole = false }: Props = $props();

  // WARNING: a browser takes seconds to lay out more cells than this.
  const mostCells = 20_000;

  const maxRows = $derived(
    Math.min(
      isWhole ? Number.POSITIVE_INFINITY : 50,
      Math.max(
        1,
        Math.floor(mostCells / Math.max(1, run.reply.results.at(-1)?.columns.length ?? 1))
      )
    )
  );

  const maxNotices = $derived(isWhole ? Number.POSITIVE_INFINITY : 20);
  const reply = $derived(run.reply);
  const result = $derived(reply.results.at(-1));
  const advice = $derived(adviceFor(run));

  const countOf = (shown: number, all: number, one: string, many: string): string =>
    all > shown
      ? `First ${Format.count(shown)} of ${Format.count(all)} ${many}`
      : Format.plural(all, one, many);

  const severityOf = (severity: string): string =>
    severity.slice(0, 1) + severity.slice(1).toLowerCase();
</script>

{#snippet cell(value: string | null)}
  {#if value === null}
    <span class="text-dim">NULL</span>
  {:else}
    {const { text, length } = $derived(cellOf(value))}
    {#if length === undefined}{text}{:else}<span class="text-dim">{length}, from</span> {text}…{/if}
  {/if}
{/snippet}

{#if reply.notices.length > 0}
  <ul class="mb-4 space-y-2">
    {#each reply.notices.slice(0, maxNotices) as notice, index (index)}
      <li class="text-label">
        <p class="wrap-anywhere whitespace-pre-wrap">
          <span class="font-bold">{severityOf(notice.severity)}:</span>
          {notice.message}
        </p>
        <Problem
          {notice}
          sql={run.sql}
        />
      </li>
    {/each}
  </ul>
  {#if reply.notices.length > maxNotices}
    <p class="text-label text-muted mb-4">
      And {Format.count(reply.notices.length - maxNotices)} more
    </p>
  {/if}
{/if}
{#if reply.error !== undefined}
  <p class="text-orange-deep text-[1.0625rem] font-bold wrap-anywhere">{reply.error.message}</p>
  {#if reply.error.position === undefined}
    <p class="mt-2 font-mono text-[0.8125rem] wrap-anywhere whitespace-pre-wrap">
      {@render cell(run.sql)}
    </p>
  {/if}
  <Problem
    notice={reply.error}
    sql={run.sql}
  />
  {#if advice !== undefined}<p class="text-label mt-2">{advice}</p>{/if}
  <p class="text-label text-muted mt-2 wrap-anywhere">
    Raised in {reply.error.routine}(), {reply.error.file}
  </p>
{:else if result !== undefined && result.copied.length > 0}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    class={[
      'font-mono text-[0.8125rem] leading-relaxed whitespace-pre',
      !isWhole && 'max-h-96 overflow-auto',
    ]}
    tabindex={isWhole ? undefined : 0}
  >
    {#each result.copied.slice(0, maxRows) as line, index (index)}
      <div class="min-h-[1lh]">{@render cell(line)}</div>
    {/each}
  </div>
  <p class="text-label text-muted mt-2">
    {countOf(Math.min(result.copied.length, maxRows), result.rowCount, 'line', 'lines')}
  </p>
{:else if result !== undefined && result.columns.length > 0}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    class={[!isWhole && 'max-h-96 overflow-auto']}
    tabindex={isWhole ? undefined : 0}
  >
    <table class="tabular text-label text-left">
      <thead class="bg-paper text-muted sticky top-0">
        <tr>
          {#each result.columns as column, index (index)}
            <th class="border-rule border-b pr-6 pb-1 font-normal whitespace-pre">{column.name}</th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each result.rows.slice(0, maxRows) as row, index (index)}
          <tr>
            {#each row as value, at (at)}
              <td
                class={[
                  'border-rule border-b py-1 pr-6 align-top whitespace-pre',
                  result.columns[at]?.name === 'QUERY PLAN' && 'font-mono text-[0.8125rem]',
                ]}
              >
                {@render cell(value)}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="text-label text-muted mt-2">
    {countOf(Math.min(result.rows.length, maxRows), result.rowCount, 'row', 'rows')}
  </p>
{:else}
  <p class="text-label font-mono">{result?.tag}</p>
{/if}
