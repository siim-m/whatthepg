<script lang="ts">
  import * as Plan from '@wyq/trace/Plan';
  import type { Result } from '#lib/debugger/Execution.ts';
  import { count, plural } from '#lib/figures/Format.ts';

  const { result, plan = false }: { readonly result: Result; readonly plan?: boolean } = $props();
  const output = $derived(result.run.reply.results.at(-1));
  const explain = $derived(output?.tag === 'EXPLAIN' && output.columns.length === 1);
</script>

{#snippet node(current: Plan.PlanNode)}
  <div class="node">
    <strong>{Plan.title(current)}</strong>
    <p>
      {count(current['Plan Rows'])} estimated
      {#if current['Actual Rows'] !== undefined}· {count(current['Actual Rows'])} actual{/if}
      {#if (current['Actual Loops'] ?? 0) > 1}
        per pass · {count(current['Actual Loops'] ?? 0)} passes
      {/if}
    </p>
    {#each Object.entries(current) as [key, value] (key)}
      {#if
        [
          'Index Cond',
          'Filter',
          'Sort Key',
          'Sort Method',
          'Rows Removed by Filter',
          'Join Filter',
          'Hash Cond',
          'Group Key',
          'Scan Direction',
        ].includes(key)
      }
        <code>{key} · {value}</code>
      {/if}
    {/each}
    {#each current.Plans ?? [] as child, i (i)}{@render node(child)}{/each}
  </div>
{/snippet}
{#if plan}
  <section class="tree">
    {#each result.run.plans as root, i (i)}
      {@render node(root)}
    {:else}
      <p>Postgres didn’t report a plan for this statement.</p>
    {/each}
  </section>
{:else if output?.columns.length}
  <div class="rows">
    <table class={{ explain }}>
      <thead>
        <tr>
          {#each output.columns as col, i (i)}<th>{col.name}</th>{/each}
        </tr>
      </thead>
      <tbody>
        {#each output.rows as row, i (i)}
          <tr>
            {#each row as value, j (j)}
              <td
                class={{
                  signal:
                    explain &&
                    value &&
                    /Rows Removed by Filter:|Index (?:Only )?Scan using /u.test(value),
                }}
              >
                {#if value === null}<em>NULL</em>{:else}{value}{/if}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
    {#if !output.rows.length}<p>No rows returned.</p>{/if}
  </div>
  <div class="summary">
    {output.rowCount > output.rows.length
      ? 'Showing the first ' + count(output.rows.length) + ' of '
      : ''}{plural(output.rowCount, 'row', 'rows')}{result.statements > 1
      ? ' · Showing statement ' + result.statements + ' of ' + result.statements
      : ''}
  </div>
{:else if output?.copied.length}
  <pre class="rows">{output.copied.join('')}</pre>
{:else}
  <div class="empty">
    <strong>{output?.tag ?? 'Done'}</strong>
    <p>{plural(result.statements, 'statement', 'statements')} completed.</p>
  </div>
{/if}

<style>
  .rows,
  .tree {
    flex: 1;
    overflow: auto;
    min-height: 0;
    min-width: 0;
    font: 13px/1.6 var(--mono);
    overscroll-behavior: contain;
  }
  .rows table {
    width: 100%;
    border-spacing: 0;
    border-collapse: separate;
    white-space: nowrap;
    text-align: left;
  }
  .rows .explain {
    table-layout: fixed;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .explain td {
    padding-block: 5px;
  }
  .explain .signal {
    color: var(--accent);
    background: #7ae4be0b;
  }
  @media (max-width: 600px) {
    .explain td {
      padding-inline: 9px;
      font-size: 12.5px;
      line-height: 1.5;
    }
  }
  th,
  td {
    font-weight: 460;
    border-right: 1px solid var(--hair);
    border-bottom: 1px solid var(--hair);
    padding: 8px 14px;
    vertical-align: top;
  }
  th {
    position: sticky;
    top: 0;
    background: var(--panel);
    color: var(--muted);
    font-size: 12px;
  }
  .summary,
  .rows p,
  .empty {
    font-size: 14px;
    color: var(--muted);
    font-family: var(--font-sans);
    padding: 13px 17px;
  }
  .summary {
    border-top: 1px solid var(--hair);
    padding-block: 10px;
    font-size: 13px;
  }
  .empty {
    padding: 24px;
  }
  .empty strong {
    font-family: var(--mono);
    font-size: 14px;
    color: var(--accent);
  }
  .empty p {
    margin-top: 7px;
  }
  em {
    color: var(--soft);
  }
  .tree {
    padding: 22px;
    font-family: var(--font-sans);
    font-size: 15px;
    color: var(--muted);
  }
  .node {
    padding: 5px 0 7px;
    overflow-wrap: anywhere;
  }
  .node .node {
    padding-left: 18px;
    border-left: 1px solid var(--rule);
    margin-top: 9px;
  }
  .node strong {
    color: var(--ink);
    font-weight: 620;
    font-size: 16px;
  }
  .node p {
    color: var(--a);
    font-size: 14px;
  }
  .node code {
    font-size: 13px;
    display: block;
    margin-top: 3px;
  }
</style>
