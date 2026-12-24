<!-- @component What a query gave back: its rows, or the error and where in Postgres it was raised. -->
<script lang="ts">
  import * as Format from '#lib/figures/Format.ts';
  import type { Run } from '#lib/run/Run.ts';

  const { run }: { readonly run: Run } = $props();

  const maxRows = 50;
  const result = $derived(run.reply.results.at(-1));
</script>

{#if run.reply.error !== undefined}
  <p class="text-orange-deep text-[1.0625rem] font-bold">{run.reply.error.message}</p>
  <p class="text-label text-muted mt-1">
    Raised in {run.reply.error.routine}(), {run.reply.error.file} line {run.reply.error.line}
  </p>
{:else if result !== undefined && result.columns.length > 0}
  <div class="max-h-96 overflow-auto">
    <table class="tabular text-label text-left">
      <thead class="bg-paper text-muted sticky top-0">
        <tr>
          {#each result.columns as column, index (index)}
            <th class="border-rule border-b pr-6 pb-1 font-normal whitespace-nowrap">
              {column.name}
            </th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each result.rows.slice(0, maxRows) as row, index (index)}
          <tr>
            {#each row as cell, at (at)}
              <td class="border-rule border-b py-1 pr-6 whitespace-nowrap">{cell ?? 'NULL'}</td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="text-label text-muted mt-2">
    {result.rows.length > maxRows
      ? `First ${maxRows} of ${Format.count(result.rows.length)} rows`
      : Format.plural(result.rows.length, 'row', 'rows')}
  </p>
{:else}
  <p class="text-label font-mono">{result?.tag}</p>
{/if}
