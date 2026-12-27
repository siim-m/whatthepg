<script lang="ts">
  import { untrack } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import { plural } from '#lib/figures/Format.ts';
  import CodeReceipt from '#lib/guide/CodeReceipt.svelte';
  import Metadata from '#lib/guide/Metadata.svelte';
  import { getSession } from '#lib/guide/Session.svelte.ts';
  import StoryShell from '#lib/guide/StoryShell.svelte';

  const { data } = $props();
  const session = getSession();

  type CustomerRow = readonly (string | null)[];

  const page1: readonly CustomerRow[] = untrack(() => data.story.page1);
  const page2: readonly CustomerRow[] = untrack(() => data.story.page2);
  let selectedId = $state<string>();

  const firstIds = new Set(page1.map((r) => r[0] ?? ''));
  const repeated = new Set(page2.map((r) => r[0] ?? '').filter((id) => firstIds.has(id)));
  const totalRows = page1.length + page2.length;
  const uniquePeople = totalRows - repeated.size;

  const selectedCustomer = $derived([...page1, ...page2].find((row) => row[0] === selectedId));
  const traceHref = 'trace?preset=pages&side=1&at=tuplesort_puttuple_common:1139';

  const handoff = () => {
    session.prepareTrace({
      preset: 'pages',
      side: 1,
      at: 'tuplesort_puttuple_common:1139',
      fromStory: { slug: 'pagination', title: 'Page 1 vs Page 2' },
    });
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
      <strong>ORDER BY country</strong>
      <span class="status tag-warn">{plural(repeated.size, 'ID repeats', 'IDs repeat')}</span>
    </div>

    <div class="sql-block">
      <code><b>SELECT</b> id, name, country <b>FROM</b> users</code>
      <code><b>ORDER BY</b> country</code>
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
        {:else}
          <strong>{totalRows} rows returned, only {uniquePeople} people.</strong> Click a
          highlighted ID to see both copies.
        {/if}
      </p>
    </div>

    <div class="panel-foot controls">
      <a
        class="cta-secondary"
        href={traceHref}
        onclick={handoff}
      >
        Edit &amp; run in SQL Tracer
        <Icon
          name="arrow"
          size={15}
        />
      </a>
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
    {traceHref}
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
  .controls {
    padding-block: 14px;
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
