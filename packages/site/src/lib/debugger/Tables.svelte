<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import { count } from '#lib/figures/Format.ts';
  import { tables as shop } from '#lib/playground/Shop.ts';
  import { initialCatalog, selectFrom, type Relation } from './Catalog.ts';
  import type { Desk } from './Desk.svelte.ts';

  const {
    desk,
    playground,
    guide = false,
  }: {
    readonly desk: Desk;
    readonly playground: () => void;
    readonly guide?: boolean;
  } = $props();

  const sheet = $derived(desk.sheet);
  const tables = $derived(sheet.sandbox ? desk.tables : initialCatalog);
  const simple = $derived(!sheet.sandbox || (!desk.edited && !desk.empty));

  let active = $state.raw<Relation>();
  let copied = $state.raw<Relation>();
  let fallback = $state.raw<Relation>();
  let data = $state.raw<Awaited<ReturnType<Desk['preview']>>>();
  let failure = $state('');

  const show = async (table: Relation) => {
    if (active === table) {
      active = undefined;

      return;
    }

    failure = '';
    data = undefined;
    active = table;

    try {
      data = await desk.preview(table);
    } catch (error) {
      failure = error instanceof Error ? error.message : 'Couldn’t load rows.';
    }
  };

  const copy = async (table: Relation) => {
    copied = undefined;
    fallback = undefined;

    try {
      await navigator.clipboard.writeText(selectFrom(table));
      copied = table;
    } catch {
      fallback = table;
    }
  };
</script>

<div class="body">
  {#if sheet.sandbox}
    <p>
      Your SQL uses its own database. Create, change or drop tables here. Changes stay here until
      you reset or reload this tab. The examples have separate copies.
    </p>
    {#if desk.catalogError}<p class="error">{desk.catalogError}</p>{/if}
  {:else}
    <p>
      We generated 10,000 users and 100,000 orders in SQL. Each order gets the next ID and a
      timestamp nine minutes after the last one. They’re fictional, and each experiment starts with
      the same data.
    </p>
    <p>To keep tables or indexes between runs, switch to Your SQL.</p>
    {#if guide}
      <a
        class="recipe"
        href="how-it-works#shop"
      >
        See the SQL that creates the shop
        <Icon
          name="arrow"
          size={15}
        />
      </a>
    {/if}
  {/if}

  {#each tables as table (table.schema + '.' + table.name)}
    {const rows = $derived(simple ? shop.find((t) => t.name === table.name)?.rows : undefined)}
    <details open={tables.length <= 3}>
      <summary>
        <span class="marker">
          <Icon
            name="right"
            size={16}
          />
        </span>
        <code>{table.schema === 'public' ? '' : table.schema + '.'}{table.name}</code>
        <span>{rows === undefined ? table.kind : count(rows) + ' rows'}</span>
      </summary>
      {#each table.columns as col (col.name)}
        <div class="col">
          <code>{col.name}</code><span>{col.type}</span>
          {#if col.key}<b>{col.key}</b>{/if}
        </div>
      {/each}
      {#if table.indexes.length}
        <details class="indexes">
          <summary>
            {table.indexes.length} {table.indexes.length === 1 ? 'index' : 'indexes'}
          </summary>
          {#each table.indexes as index (index)}<code>{index}</code>{/each}
        </details>
      {/if}
      <div class="table-actions">
        <button
          class="quiet peek"
          disabled={desk.busy}
          onclick={() => show(table)}
        >
          {active === table ? 'Hide rows' : 'Preview rows'}
          <Icon
            name={active === table ? 'down' : 'right'}
            size={15}
          />
        </button>
        <button
          class="quiet"
          title={selectFrom(table)}
          onclick={() => copy(table)}
        >
          {copied === table ? 'Copied' : 'Copy SELECT'}
        </button>
      </div>
      {#if fallback === table}<pre>{selectFrom(table)}</pre>{/if}
      {#if active === table}
        {#if desk.busy}
          <div class="pending">
            <span class="spinner"></span>{desk.progress}<button
              class="quiet"
              onclick={desk.stop}
            >
              Stop
            </button>
          </div>
        {:else if failure}
          <div class="pending error">{failure}</div>
        {:else if data?.rows.length}
          <div class="peek-scroll">
            <table aria-label={'Up to 20 rows from ' + table.name}>
              <thead>
                <tr>
                  {#each data.columns as col, i (i)}<th>{col.name}</th>{/each}
                </tr>
              </thead>
              <tbody>
                {#each data.rows as row, i (i)}
                  <tr>
                    {#each row as value, j (j)}
                      <td>
                        {#if value === null}<em>NULL</em>{:else}{value}{/if}
                      </td>
                    {/each}
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          <div class="caption">Showing up to 20 rows · No sort order</div>
        {:else}
          <div class="pending">No rows returned.</div>
        {/if}
      {/if}
    </details>
  {:else}
    <div class="none">No tables yet. Run a CREATE TABLE statement, then open this list again.</div>
  {/each}
  {#if !sheet.sandbox}
    <button
      class="primary"
      onclick={playground}
      disabled={desk.busy}
    >
      Open Your SQL
      <Icon
        name="arrow"
        size={15}
      />
    </button>
  {/if}
</div>

<style>
  .recipe {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 15px;
    line-height: 1.35;
    min-height: 40px;
    color: var(--accent);
    text-underline-offset: 3px;
  }
  .body {
    padding: 18px 23px 24px;
  }
  p,
  .none {
    font-size: 15px;
    color: var(--muted);
    line-height: 1.5;
    margin-bottom: 12px;
  }
  .error {
    color: var(--danger);
  }
  details {
    background: var(--base);
    border: 1px solid var(--rule);
    border-radius: 8px;
    margin: 17px 0;
  }
  summary {
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    padding: 12px;
    color: var(--ink);
    font-size: 15px;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  .marker {
    color: var(--accent);
  }
  details[open] > summary .marker {
    transform: rotate(90deg);
  }
  summary code,
  .col > * {
    overflow-wrap: anywhere;
    min-width: 0;
  }
  summary span:last-child {
    margin-left: auto;
    color: var(--soft);
    font-size: 13px;
    flex-shrink: 0;
  }
  .col {
    display: grid;
    grid-template-columns: 1fr 1.4fr 76px;
    align-items: center;
    padding: 8px 13px 8px 18px;
    font-size: 13px;
    gap: 6px;
    color: var(--muted);
    border-top: 1px solid var(--hair);
  }
  .col code {
    color: var(--ink);
  }
  b {
    text-align: right;
    font-size: 12px;
    color: var(--a);
    font-weight: 540;
  }
  .indexes {
    margin: 0;
    border: none;
    border-top: 1px solid var(--hair);
  }
  .indexes summary {
    font-size: 13px;
    padding: 10px 18px;
    color: var(--muted);
  }
  .indexes code {
    display: block;
    color: var(--soft);
    padding: 0 18px 10px;
    font-size: 12px;
    overflow-wrap: anywhere;
  }
  .table-actions,
  .pending {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    gap: 4px;
    padding: 5px 9px;
    border-top: 1px solid var(--hair);
  }
  .table-actions .peek {
    color: var(--accent);
  }
  .pending,
  .caption,
  pre {
    color: var(--muted);
    padding: 11px 17px;
    font-size: 13px;
  }
  .pending.error {
    color: var(--danger);
  }
  .peek-scroll {
    overflow: auto;
    max-height: min(28dvh, 220px);
    overscroll-behavior: contain;
  }
  table {
    font: 12px var(--mono);
    white-space: nowrap;
    min-width: 100%;
    text-align: left;
    border-spacing: 0;
    border-collapse: separate;
  }
  th,
  td {
    font-weight: 450;
    padding: 6px 12px;
    border-top: 1px solid var(--hair);
    border-right: 1px solid var(--hair);
  }
  th {
    position: sticky;
    top: 0;
    background: var(--raised);
    font-size: 11.5px;
  }
  td,
  em {
    color: var(--muted);
  }
  pre {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    user-select: all;
  }
  .caption {
    font-size: 12px;
    color: var(--soft);
  }
  .none {
    padding: 35px 20px;
    text-align: center;
    border: 1px dashed var(--rule);
    border-radius: 8px;
  }
  @media (max-width: 560px) {
    .body {
      padding-inline: 15px;
    }
    .col {
      padding-inline: 10px;
      grid-template-columns: 1fr 1.3fr 66px;
      font-size: 12px;
    }
  }
</style>
