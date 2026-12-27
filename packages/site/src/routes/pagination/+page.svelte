<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import type { Result } from '#lib/debugger/Execution.ts';
  import { experiments, pageSql, type Pair } from '#lib/debugger/Experiments.ts';
  import { plural } from '#lib/figures/Format.ts';
  import CodeReceipt from '#lib/guide/CodeReceipt.svelte';
  import { LiveRunner } from '#lib/guide/LiveRun.svelte.ts';
  import Metadata from '#lib/guide/Metadata.svelte';
  import { getSession } from '#lib/guide/Session.svelte.ts';
  import StoryShell from '#lib/guide/StoryShell.svelte';
  import { rows as rowsOf } from '#lib/run/Run.ts';

  const { data } = $props();
  const session = getSession();
  const runner = new LiveRunner(session.lab);
  const scenario = experiments[2];

  onDestroy(() => {
    if (runner.busy) runner.stop();
  });

  type CustomerRow = readonly (string | null)[];

  let page1 = $state<readonly CustomerRow[]>(untrack(() => data.story.page1));
  let page2 = $state<readonly CustomerRow[]>(untrack(() => data.story.page2));
  let withTieBreak = $state(false);
  let live = $state(false);
  let livePair = $state.raw<Pair<Result>>();
  let selectedId = $state<string>();

  const repeated = $derived.by(() => {
    const first = new Set(page1.map((r) => r[0] ?? ''));

    return new Set(page2.map((r) => r[0] ?? '').filter((id) => first.has(id)));
  });

  const totalRows = $derived(page1.length + page2.length);
  const uniquePeople = $derived(totalRows - repeated.size);

  const selectedCustomer = $derived([...page1, ...page2].find((row) => row[0] === selectedId));

  const runPages = async (stable: boolean) => {
    const statements: Pair<string> = [pageSql(0, stable), pageSql(1, stable)];
    const pair = await runner.runPair(scenario, statements, true);

    if (!pair) return;
    livePair = pair;
    live = true;
    withTieBreak = stable;
    page1 = rowsOf(pair[0].run);
    page2 = rowsOf(pair[1].run);
    selectedId = undefined;
  };

  const handoff = () => {
    const payload = {
      preset: 'pages' as const,
      side: 1 as const,
      at: 'tuplesort_puttuple_common:1139',
      fromStory: { slug: 'pagination', title: 'Page 1 vs Page 2' },
    };

    if (livePair && runner.atlas) {
      session.prepareTrace({ ...payload, results: livePair, atlas: runner.atlas });
    } else {
      session.prepareTrace(payload);
    }
  };
</script>

<Metadata
  address={data.address}
  path="pagination"
  title="Why rows repeat across pages in PostgreSQL · What the PG?"
  description="Paginate users sorted by country with LIMIT 10 OFFSET 0 and OFFSET 10. Eight people appear on both pages because Postgres switches sort strategies at row 21."
/>

<StoryShell
  slug="pagination"
  title="Why does the same person appear on two pages?"
  lead="Sort customers by country. Ask for the first 10 rows, then skip 10 and ask for the next 10. Eight customers show up on both pages."
>
  <section
    class="panel-box"
    aria-label="Page 1 and Page 2 customer IDs"
  >
    <div class="panel-head">
      <strong>{withTieBreak ? 'ORDER BY country, id' : 'ORDER BY country'}</strong>
      {#if repeated.size > 0}
        <span class="status tag-warn">{plural(repeated.size, 'ID repeats', 'IDs repeat')}</span>
      {:else}
        <span class="status tag-good">{uniquePeople} distinct people</span>
      {/if}
    </div>

    <div class="sql-block">
      <code><b>SELECT</b> id, name, country <b>FROM</b> users</code>
      <code>
        <b>ORDER BY</b> country{#if withTieBreak}<mark>, id</mark>{/if}
      </code>
      <code class="diff-a">− <b>LIMIT</b> 10 <b>OFFSET</b> 0;</code>
      <code class="diff-b">+ <b>LIMIT</b> 10 <b>OFFSET</b> 10;</code>
    </div>

    <div class="pages">
      {#each [page1, page2] as list, idx (idx)}
        <div class="page-group">
          <div class="page-label">
            <span class={['letter', idx === 1 && 'b']}>{idx === 0 ? 'A' : 'B'}</span>
            <strong>Page {idx + 1}</strong>
            <span>LIMIT 10 OFFSET {idx * 10}</span>
          </div>
          <div class="id-grid">
            {#each list as customer, rowIdx (rowIdx)}
              {const id = $derived(customer[0] ?? '')}
              {const dup = $derived(repeated.has(id))}
              <button
                class={['id-cell', dup && 'dup', selectedId === id && 'selected']}
                aria-pressed={selectedId === id}
                onclick={() => (selectedId = selectedId === id ? undefined : id)}
              >
                {id}
              </button>
            {/each}
          </div>
        </div>
      {/each}

      <p
        class="pick-info"
        aria-live="polite"
      >
        {#if selectedCustomer}
          <strong>#{selectedCustomer[0]}</strong> {selectedCustomer[1]} ·
          {selectedCustomer[2]}{repeated.has(selectedId ?? '') ? ' · appears on both pages' : ''}
        {:else if repeated.size > 0}
          <strong>{totalRows} rows returned, only {uniquePeople} people.</strong> Click a
          highlighted ID to see both copies.
        {:else}
          <strong>{totalRows} rows returned, {uniquePeople} unique people.</strong> Adding
          <code>id</code> breaks every country tie consistently.
        {/if}
      </p>
    </div>

    {#if runner.error}
      <p
        class="alert pad"
        role="alert"
      >
        {runner.error}
      </p>
    {/if}

    <div class="panel-foot controls">
      {#if runner.busy}
        <div
          class="busy"
          role="status"
        >
          <span class="spinner"></span>{runner.progress}
          <button
            class="quiet"
            onclick={runner.stop}
          >
            Stop
          </button>
        </div>
      {:else}
        <div class="btn-row">
          <button
            class="cta"
            onclick={() => runPages(!withTieBreak)}
          >
            <Icon
              name="play"
              size={14}
            />{withTieBreak ? 'Remove , id tie-breaker' : 'Add , id tie-breaker'}
          </button>
          <button
            class="cta-secondary"
            onclick={() => runPages(withTieBreak)}
          >
            {live ? 'Run again' : 'Run live'}
          </button>
        </div>
      {/if}
    </div>
  </section>

  <section class="prose">
    <h2>Why OFFSET changes the sort order</h2>
    <p>
      Every customer in these two pages lives in <strong>Canada</strong>. Because the query only
      sorts by <code>country</code>, SQL leaves tie order unspecified. Any order among Canadian
      users is valid.
    </p>
    <p>
      Page 1 only needs the top <strong>10</strong> rows (<code>bound = 10</code>). Page 2 needs the
      top <strong>20</strong> so it can skip the first 10 (<code>bound = 20</code>). Rather than
      sorting all 10,000 users in memory, Postgres switches to a bounded top-N heap as soon as it
      buffers more than <code>bound * 2</code> rows. Page 1 hits that switch at
      <strong>row 21</strong>; Page 2 keeps collecting until <strong>row 41</strong>.
    </p>
    <p>
      Switching to a heap at a different point shuffles which tied rows survive. Always add a unique
      tie-breaker like <code>ORDER BY country, id</code> (and for live tables with inserts, use
      keyset pagination instead of <code>OFFSET</code>).
    </p>
  </section>

  <CodeReceipt
    excerpt={data.story.excerpt}
    traceHref="trace?preset=pages&side=1&at=tuplesort_puttuple_common:1139"
    onTrace={handoff}
    note="At the 21st user read from disk, Page 1 (bound = 10) crosses 21 > 20 and switches to a bounded heapsort. Page 2 (bound = 20) checks 21 > 40 and keeps collecting."
  />
</StoryShell>

<style>
  .status {
    font-weight: 620;
  }
  .sql-block {
    padding: 16px 22px;
    background: var(--base);
    border-bottom: 1px solid var(--hair);
    font: 500 14.5px/1.75 var(--mono);
    overflow-x: auto;
  }
  .sql-block code {
    display: block;
    white-space: pre;
    color: var(--ink);
  }
  .sql-block b {
    color: var(--keyword);
    font-weight: 550;
  }
  .sql-block mark {
    background: #7ae4be24;
    color: var(--accent);
    padding: 1px 5px;
    border-radius: 4px;
  }
  .diff-a {
    color: var(--a) !important;
    background: #83d9ff10;
    margin: 4px -22px 0;
    padding: 0 22px;
  }
  .diff-b {
    color: var(--b) !important;
    background: #c5abff10;
    margin: 0 -22px;
    padding: 0 22px;
  }
  .pages {
    padding: 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .page-label {
    display: flex;
    align-items: center;
    gap: 9px;
    margin-bottom: 10px;
    font-size: 14px;
  }
  .page-label strong {
    color: var(--ink);
    font-weight: 620;
  }
  .page-label span:last-child {
    font: 480 12.5px var(--mono);
    color: var(--soft);
  }
  .id-grid {
    display: grid;
    grid-template-columns: repeat(10, minmax(0, 1fr));
    gap: 7px;
  }
  .id-cell {
    min-height: 40px;
    border-radius: 6px;
    border: 1px solid var(--rule);
    background: var(--panel);
    color: var(--body-text);
    font: 600 14px var(--mono);
  }
  .id-cell.dup {
    background: var(--warn-bg);
    border-color: #ffab7655;
    color: var(--warn);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .id-cell:hover {
    border-color: var(--accent);
    color: var(--ink);
  }
  .id-cell.selected {
    background: #7ae4be22;
    border-color: var(--accent);
    color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent);
  }
  .pick-info {
    font-size: 14.5px;
    color: var(--body-text);
    line-height: 1.5;
    min-height: 1.5em;
  }
  .pick-info strong {
    color: var(--ink);
  }
  .pad {
    padding: 10px 22px;
  }
  .controls {
    padding-block: 14px;
  }
  .btn-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }
  @media (max-width: 720px) {
    .id-grid {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }
  }
  @media (max-width: 640px) {
    .sql-block,
    .pages {
      padding-inline: 15px;
    }
    .diff-a,
    .diff-b {
      margin-inline: -15px;
      padding-inline: 15px;
    }
    .sql-block {
      font-size: 12.5px;
    }
  }
</style>
