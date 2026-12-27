<script lang="ts">
  import { untrack } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import { count } from '#lib/figures/Format.ts';
  import CodeReceipt from '#lib/guide/CodeReceipt.svelte';
  import Metadata from '#lib/guide/Metadata.svelte';
  import { getSession } from '#lib/guide/Session.svelte.ts';
  import StoryShell from '#lib/guide/StoryShell.svelte';

  const { data } = $props();
  const session = getSession();

  const { orders, point33, point34 } = untrack(() => {
    const p33 = data.story.facts.points.find((p) => p.limit === 33);
    const p34 = data.story.facts.points.find((p) => p.limit === 34);

    if (!p33 || !p34) throw new Error('Missing LIMIT 33/34 summary data');

    return { orders: data.story.facts.orders, point33: p33, point34: p34 };
  });

  const fmtMs = (ms: number) =>
    ms < 0.1 ? '<0.1 ms' : ms < 10 ? ms.toFixed(1) + ' ms' : Math.round(ms) + ' ms';

  const traceHref = 'trace?preset=limit&side=1&at=compare_path_costs_fuzzily:199';

  const handoff = () => {
    session.prepareTrace({
      preset: 'limit',
      side: 1,
      at: 'compare_path_costs_fuzzily:199',
      fromStory: { slug: 'limit', title: 'LIMIT 33 vs 34' },
    });
  };
</script>

<Metadata
  address={data.address}
  path="limit"
  title="Why LIMIT 34 can be 40× faster than LIMIT 33 in PostgreSQL · What the PG?"
  description="Ask for 33 recent orders and Postgres checks 98,592 rows. Ask for 34 and it checks 1,441. Trace the planner cost comparison in pathnode.c."
/>

<StoryShell
  slug="limit"
  title="Can asking for one more row make a query 40× faster?"
  lead="Find recent orders in a 100,000-row orders table, oldest first. Change only the LIMIT from 33 to 34."
>
  <section
    class="panel-box"
    aria-label="LIMIT 33 vs LIMIT 34 comparison"
  >
    <div class="sql-block">
      <code><b>SELECT</b> * <b>FROM</b> orders</code>
      <code><b>WHERE</b> placed_at &gt;= <i>'2025-09-08'</i></code>
      <code><b>ORDER BY</b> id</code>
      <code class="diff-a">− <b>LIMIT</b> 33;</code>
      <code class="diff-b">+ <b>LIMIT</b> 34;</code>
    </div>

    <div class="orders">
      <div class="row-item">
        <div class="row-head">
          <span class="letter">A</span>
          <code>LIMIT 33</code>
          <span class="method">ID index</span>
          <strong class="tag-warn">
            {count(point33.rowsRead)} checked · {fmtMs(point33.milliseconds)}
          </strong>
        </div>
        <div
          class="track"
          aria-hidden="true"
        >
          <div
            class="fill warn"
            style:width={(100 * point33.rowsRead) / orders + '%'}
          ></div>
        </div>
        <p>
          Starts at ID #1 and discards {count(point33.rowsRead - 33)} older rows before finding 33
          recent ones.
        </p>
      </div>

      <div class="row-item">
        <div class="row-head">
          <span class="letter b">B</span>
          <code>LIMIT 34</code>
          <span class="method">Date index + sort</span>
          <strong class="tag-good">
            {count(point34.rowsRead)} checked · {fmtMs(point34.milliseconds)}
          </strong>
        </div>
        <div
          class="track"
          aria-hidden="true"
        >
          <div
            class="fill good right"
            style:width={(100 * point34.rowsRead) / orders + '%'}
          ></div>
        </div>
        <p>
          Jumps straight to September 8 in the date index, reads all {count(point34.rowsRead)}
          recent rows, and sorts by ID.
        </p>
      </div>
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
    <h2>Why Postgres picked the wrong index for 33</h2>
    <p>
      The planner estimated 1,323 matching rows out of 100,000. Assuming those matches were spread
      evenly across the IDs, it expected to hit 33 matches after checking roughly
      <strong>2,494 rows</strong>. That looks cheaper than sorting the date index.
    </p>
    <p>
      In this table, every newer order gets a higher ID, so the first matching date is at ID
      <strong>#98,560</strong>. Each extra row in <code>LIMIT</code> raises the ID scan’s estimated
      cost (<strong>{data.story.costs[0].id.toFixed(2)}</strong> at 33 →
      <strong>{data.story.costs[1].id.toFixed(2)}</strong> at 34), while reading and sorting all
      recent dates barely moves (<strong>{data.story.costs[0].date.toFixed(2)}</strong> →
      <strong>{data.story.costs[1].date.toFixed(2)}</strong>). At 34 the curves cross.
    </p>
    <p>
      <strong>34 is specific to this table’s data and settings.</strong> Other dates or tables move
      the cliff or remove it. Use <a href="how-it-works#planner">EXPLAIN ANALYZE</a> in your own app
      and watch for high <code>Rows Removed by Filter</code>.
    </p>
  </section>

  <CodeReceipt
    excerpt={data.story.excerpt}
    {traceHref}
    onTrace={handoff}
    note="In compare_path_costs_fuzzily(), path1 is the ID index and path2 is the date index + sort. Postgres gives a 1% fuzz_factor margin before letting the slower-starting date plan survive."
  />
</StoryShell>

<style>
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
  .sql-block i {
    color: var(--gold);
    font-style: normal;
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
  .orders {
    padding: 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .row-item p {
    font-size: 14px;
    color: var(--muted);
    margin-top: 7px;
    line-height: 1.45;
  }
  .row-head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 10px;
  }
  .row-head code {
    font-weight: 620;
    font-size: 14.5px;
  }
  .row-head .method {
    font-size: 13.5px;
    color: var(--soft);
  }
  .row-head strong {
    margin-left: auto;
    font: 600 14.5px var(--mono);
  }
  .track {
    height: 12px;
    background: var(--raised);
    border-radius: 3px;
    margin-top: 8px;
    overflow: hidden;
  }
  .fill {
    height: 100%;
    border-radius: 3px;
  }
  .fill.warn {
    background: var(--warn);
  }
  .fill.good {
    background: var(--accent);
  }
  .fill.right {
    margin-left: auto;
  }
  .controls {
    padding-block: 14px;
  }
  @media (max-width: 640px) {
    .sql-block,
    .orders {
      padding-inline: 15px;
    }
    .diff-a,
    .diff-b {
      margin-inline: -15px;
      padding-inline: 15px;
    }
    .sql-block {
      font-size: 13px;
    }
    .row-head strong {
      width: 100%;
      margin-left: 0;
    }
  }
</style>
