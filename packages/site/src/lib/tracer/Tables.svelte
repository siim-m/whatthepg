<script lang="ts">
  import { count } from '#lib/site/Format.ts';
  import Icon from '#lib/site/Icon.svelte';
  import { initialCatalog, selectFrom, type Relation } from './Catalog.ts';
  import { tables as shop } from './ShopTables.ts';
  import type { Tracer } from './Tracer.svelte.ts';

  const {
    tracer,
    playground,
    guide = false,
  }: {
    readonly tracer: Tracer;
    readonly playground: () => void;
    readonly guide?: boolean;
  } = $props();

  const workspace = $derived(tracer.workspace);
  const tables = $derived(workspace.sandbox ? tracer.tables : initialCatalog);
  const simple = $derived(!workspace.sandbox || (!tracer.edited && !tracer.empty));

  let active = $state.raw<Relation>();
  let copied = $state.raw<Relation>();
  let fallback = $state.raw<Relation>();
  let data = $state.raw<Awaited<ReturnType<Tracer['preview']>>>();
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
      data = await tracer.preview(table);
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
  {#if workspace.sandbox}
    <p class="intro">
      Tables stay across runs until you reset or reload. Run <code>CREATE TABLE</code> to add your
      own.
    </p>
    {#if tracer.catalogError}<p class="error">{tracer.catalogError}</p>{/if}
  {:else}
    <p class="intro">10,000 users and 100,000 orders. Compare runs reset to these two tables.</p>
    <button
      class="secondary create-btn"
      onclick={playground}
      disabled={tracer.busy}
    >
      Create your own tables
      <Icon
        name="arrow"
        size={14}
      />
    </button>
    {#if guide}
      <a
        class="recipe"
        href="how-it-works#shop"
      >
        See the SQL that creates the sample tables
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
            size={15}
          />
        </span>
        <code>{table.schema === 'public' ? '' : table.schema + '.'}{table.name}</code>
        <span>{rows === undefined ? table.kind : count(rows) + ' rows'}</span>
      </summary>
      {#each table.columns as col (col.name)}
        <div class="col">
          <code>{col.name}</code><span>{col.type}</span>
          {#if col.key}
            <b title={col.key}>{col.key === 'primary key' ? 'PK' : col.key}</b>
          {/if}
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
          disabled={tracer.busy}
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
        {#if tracer.busy}
          <div class="pending">
            <span class="spinner"></span>{tracer.progress}<button
              class="quiet"
              onclick={tracer.stop}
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
    <div class="none">
      No tables yet. Run a <code>CREATE TABLE</code> statement to add one here.
    </div>
  {/each}
</div>

<style>
  .recipe {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13.5px;
    line-height: 1.35;
    min-height: 36px;
    color: var(--accent);
    text-underline-offset: 3px;
  }
  .body {
    padding: 14px 14px 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .intro,
  .error,
  .none {
    font-size: 13.5px;
    color: var(--muted);
    line-height: 1.48;
  }
  .intro code,
  .none code {
    color: var(--ink);
    font-size: 12.5px;
  }
  .create-btn {
    width: 100%;
    justify-content: space-between;
    min-height: 36px;
    padding: 0 12px;
    font-size: 13px;
  }
  .error {
    color: var(--danger);
  }
  details {
    background: var(--base);
    border: 1px solid var(--rule);
    border-radius: 8px;
  }
  summary {
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    padding: 10px 11px;
    color: var(--ink);
    font-size: 14px;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  .marker {
    color: var(--accent);
    flex: none;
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
    font-size: 12px;
    flex-shrink: 0;
  }
  .col {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: baseline;
    padding: 6px 11px 6px 13px;
    font-size: 12.5px;
    gap: 8px;
    color: var(--muted);
    border-top: 1px solid var(--hair);
  }
  .col code {
    color: var(--ink);
  }
  .col span {
    font-family: var(--mono);
    font-size: 11.5px;
    color: var(--soft);
  }
  b {
    text-align: right;
    font-size: 11px;
    color: var(--a);
    font-weight: 560;
    white-space: nowrap;
  }
  .indexes {
    margin: 0;
    border: none;
    border-top: 1px solid var(--hair);
    border-radius: 0;
  }
  .indexes summary {
    font-size: 12.5px;
    padding: 8px 13px;
    color: var(--muted);
  }
  .indexes code {
    display: block;
    color: var(--soft);
    padding: 0 13px 8px;
    font-size: 11.5px;
    overflow-wrap: anywhere;
  }
  .table-actions,
  .pending {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12.5px;
    gap: 4px;
    padding: 4px 7px;
    border-top: 1px solid var(--hair);
  }
  .table-actions .peek {
    color: var(--accent);
  }
  .pending,
  .caption,
  pre {
    color: var(--muted);
    padding: 9px 12px;
    font-size: 12.5px;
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
    font: 11.5px var(--mono);
    white-space: nowrap;
    min-width: 100%;
    text-align: left;
    border-spacing: 0;
    border-collapse: separate;
  }
  th,
  td {
    font-weight: 450;
    padding: 5px 10px;
    border-top: 1px solid var(--hair);
    border-right: 1px solid var(--hair);
  }
  th {
    position: sticky;
    top: 0;
    background: var(--raised);
    font-size: 11px;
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
    font-size: 11.5px;
    color: var(--soft);
  }
  .none {
    padding: 24px 14px;
    text-align: center;
    border: 1px dashed var(--rule);
    border-radius: 8px;
  }
</style>
