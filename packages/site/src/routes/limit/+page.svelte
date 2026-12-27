<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { maxLimit } from '#lib/chapters/LimitCliff.ts';
  import Icon from '#lib/controls/Icon.svelte';
  import { workOf, type Result } from '#lib/debugger/Execution.ts';
  import { experiments, type Pair } from '#lib/debugger/Experiments.ts';
  import { count } from '#lib/figures/Format.ts';
  import CodeReceipt from '#lib/guide/CodeReceipt.svelte';
  import { LiveRunner } from '#lib/guide/LiveRun.svelte.ts';
  import Metadata from '#lib/guide/Metadata.svelte';
  import { getSession } from '#lib/guide/Session.svelte.ts';
  import StoryShell from '#lib/guide/StoryShell.svelte';
  import { liveLimit, newestFirst } from '#lib/limit/Model.ts';

  const { data } = $props();
  const session = getSession();
  const runner = new LiveRunner(session.lab);
  const scenario = experiments[1];

  onDestroy(() => {
    if (runner.busy) runner.stop();
  });

  const { orders, point33, point34 } = untrack(() => {
    const p33 = data.story.facts.points.find((p) => p.limit === 33);
    const p34 = data.story.facts.points.find((p) => p.limit === 34);

    if (!p33 || !p34) throw new Error('Missing LIMIT 33/34 summary data');

    return { orders: data.story.facts.orders, point33: p33, point34: p34 };
  });

  let ms33 = $state(point33.milliseconds);
  let ms34 = $state(point34.milliseconds);
  let checked33 = $state(point33.rowsRead);
  let checked34 = $state(point34.rowsRead);
  let live = $state(false);
  let livePair = $state.raw<Pair<Result>>();

  let customLimit = $state(1);

  let customResult = $state<{
    readonly limit: number;
    readonly ms: number;
    readonly checked: number;
    readonly method: string;
  }>();

  let descResult = $state<{
    readonly ms: number;
    readonly checked: number;
    readonly method: string;
  }>();

  const fmtMs = (ms: number) =>
    ms < 0.1 ? '<0.1 ms' : ms < 10 ? ms.toFixed(1) + ' ms' : Math.round(ms) + ' ms';

  const validCustom = $derived(
    Number.isInteger(customLimit) && customLimit >= 1 && customLimit <= maxLimit
  );

  const nudge = (delta: number) => {
    customLimit = Math.max(1, Math.min(maxLimit, (customLimit || 1) + delta));
  };

  const runLivePair = async () => {
    const pair = await runner.runPair(scenario, scenario.sql, true);

    if (!pair) return;
    livePair = pair;
    live = true;
    const w0 = workOf(pair[0].run);
    const w1 = workOf(pair[1].run);
    ms33 = pair[0].timing?.ms ?? pair[0].run.milliseconds;
    ms34 = pair[1].timing?.ms ?? pair[1].run.milliseconds;

    if (w0.checked !== undefined) checked33 = w0.checked;

    if (w1.checked !== undefined) checked34 = w1.checked;
  };

  const runCustom = async () => {
    if (!validCustom) return;
    const n = customLimit;

    const res = await runner.run((_atlas, task) =>
      runner.runOne(scenario, 1, liveLimit(n), task, true)
    );

    if (!res) return;
    const w = workOf(res.run);
    customResult = {
      limit: n,
      ms: res.timing?.ms ?? res.run.milliseconds,
      checked: w.checked ?? 0,
      method: w.method,
    };
  };

  const runDesc = async () => {
    const res = await runner.run((_atlas, task) =>
      runner.runOne(scenario, 1, newestFirst, task, true)
    );

    if (!res) return;
    const w = workOf(res.run);
    descResult = {
      ms: res.timing?.ms ?? res.run.milliseconds,
      checked: w.checked ?? 0,
      method: w.method,
    };
  };

  const handoff = (target: string, side: 0 | 1 = 1) => {
    const payload = {
      preset: 'limit' as const,
      side,
      at: target,
      fromStory: { slug: 'limit', title: 'LIMIT 33 vs 34' },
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
  path="limit"
  title="Why LIMIT 34 can be 40× faster than LIMIT 33 in PostgreSQL · What the PG?"
  description="Ask for 33 recent orders and Postgres checks 98,592 rows. Ask for 34 and it checks 1,441. Run both live and trace the planner cost comparison in pathnode.c."
/>

<StoryShell
  slug="limit"
  title="Can asking for one more row make a query 40× faster?"
  lead="Find recent orders in a 100,000-row shop, oldest first. Change only the LIMIT from 33 to 34."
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
      <div class="axis">
        <span>Oldest · #1</span>
        <span>Newest · #{count(orders)}</span>
      </div>

      <div class="row-item">
        <div class="row-head">
          <span class="letter">A</span>
          <code>LIMIT 33</code>
          <span class="method">ID index</span>
          <strong class="tag-warn">{count(checked33)} checked · {fmtMs(ms33)}</strong>
        </div>
        <div
          class="track"
          aria-hidden="true"
        >
          <div
            class="fill warn"
            style:width={(100 * checked33) / orders + '%'}
          ></div>
        </div>
        <p>
          Starts at ID #1 and discards {count(checked33 - 33)} old orders before finding 33 recent
          ones.
        </p>
      </div>

      <div class="row-item">
        <div class="row-head">
          <span class="letter b">B</span>
          <code>LIMIT 34</code>
          <span class="method">Date index + sort</span>
          <strong class="tag-good">{count(checked34)} checked · {fmtMs(ms34)}</strong>
        </div>
        <div
          class="track"
          aria-hidden="true"
        >
          <div
            class="fill good right"
            style:width={(100 * checked34) / orders + '%'}
          ></div>
        </div>
        <p>
          Jumps straight to September 8 in the date index, reads all {count(checked34)} recent
          orders, and sorts by ID.
        </p>
      </div>
    </div>

    <div class="experiments">
      <div class="try-box">
        <span class="try-label">Try another LIMIT (1–{maxLimit}):</span>
        <div class="stepper">
          <button
            aria-label="Decrease limit"
            disabled={runner.busy || customLimit <= 1}
            onclick={() => nudge(-1)}
          >
            −
          </button>
          <input
            type="number"
            aria-label="Custom limit"
            min="1"
            max={maxLimit}
            bind:value={customLimit}
            disabled={runner.busy}
            onkeydown={(e) => {
              if (e.key === 'Enter' && validCustom) void runCustom();
            }}
          />
          <button
            aria-label="Increase limit"
            disabled={runner.busy || customLimit >= maxLimit}
            onclick={() => nudge(1)}
          >
            +
          </button>
        </div>
        <button
          class="cta-secondary"
          disabled={runner.busy || !validCustom}
          onclick={runCustom}
        >
          Run LIMIT {validCustom ? customLimit : '?'}
        </button>
        <button
          class="cta-secondary"
          disabled={runner.busy}
          onclick={runDesc}
        >
          Try ORDER BY id DESC
        </button>
      </div>

      {#if customResult}
        <div
          class="live-note"
          aria-live="polite"
        >
          <strong>LIMIT {customResult.limit}</strong> used <code>{customResult.method}</code> ·
          <strong class={customResult.checked > 5000 ? 'tag-warn' : 'tag-good'}>
            {count(customResult.checked)} orders checked
          </strong>
          ({fmtMs(customResult.ms)}).
          {#if customResult.limit === 1}
            Asking for 1 row still walks past 98,559 old orders.
          {/if}
        </div>
      {/if}

      {#if descResult}
        <div
          class="live-note good"
          aria-live="polite"
        >
          <strong class="tag-good">ORDER BY id DESC LIMIT 33</strong> read the same ID index
          backwards: <strong>{count(descResult.checked)} orders checked</strong> ({fmtMs(
            descResult.ms
          )}). Same filter, newest 33 rows instead of oldest.
        </div>
      {/if}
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
        <button
          class="cta"
          onclick={runLivePair}
        >
          <Icon
            name="play"
            size={14}
          />{live ? 'Run 33 vs 34 again' : 'Run 33 vs 34 live'}
        </button>
      {/if}
    </div>
  </section>

  <section class="prose">
    <h2>Why Postgres picked the wrong index for 33</h2>
    <p>
      The planner estimated 1,323 matching orders out of 100,000. Assuming those matches were spread
      evenly across the IDs, it expected to hit 33 matches after checking roughly
      <strong>2,494 rows</strong>. That looks cheaper than sorting the date index.
    </p>
    <p>
      In this shop, every newer order gets a higher ID, so the first matching date is at ID
      <strong>#98,560</strong>. Each extra row in <code>LIMIT</code> raises the ID scan’s estimated
      cost (<strong>{data.story.costs[0].id.toFixed(2)}</strong> at 33 →
      <strong>{data.story.costs[1].id.toFixed(2)}</strong> at 34), while reading and sorting all
      recent dates barely moves (<strong>{data.story.costs[0].date.toFixed(2)}</strong> →
      <strong>{data.story.costs[1].date.toFixed(2)}</strong>). At 34 the curves cross.
    </p>
    <p>
      <strong>34 is specific to this shop’s data and settings.</strong> Other dates or tables move
      the cliff or remove it. Use <a href="how-it-works#planner">EXPLAIN ANALYZE</a> in your own app
      and watch for high <code>Rows Removed by Filter</code>.
    </p>
  </section>

  <CodeReceipt
    excerpt={data.story.excerpt}
    traceHref="trace?preset=limit&side=1&at=compare_path_costs_fuzzily:199"
    onTrace={() => handoff('compare_path_costs_fuzzily:199', 1)}
    note="In compare_path_costs_fuzzily(), path1 is the ID index and path2 is the date index + sort. Postgres gives a 1% fuzz_factor margin before letting the slower-starting date plan survive."
  />

  <details class="extra-code">
    <summary>
      Final tie-breaker at pathnode.c:97
      <Icon
        name="down"
        size={17}
      />
    </summary>
    <div class="extra-body">
      <p>
        At LIMIT 33, the date plan is pruned inside <code>compare_path_costs_fuzzily()</code>. At
        LIMIT 34 both plans survive, and <code>compare_path_costs()</code> picks the lower total
        cost directly (note Postgres passes the date plan as <code>path1</code> here).
      </p>
      <CodeReceipt
        excerpt={data.story.finalExcerpt}
        secondary
        traceHref="trace?preset=limit&side=1&at=compare_path_costs:97"
        onTrace={() => handoff('compare_path_costs:97', 1)}
      />
    </div>
  </details>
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
  .axis {
    display: flex;
    align-items: center;
    gap: 12px;
    font: 480 12.5px var(--mono);
    color: var(--soft);
  }
  .axis::before {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--rule);
    order: 1;
  }
  .axis span:last-child {
    order: 2;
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
  .experiments {
    border-top: 1px solid var(--hair);
    background: var(--base);
    padding: 14px 22px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .try-box {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }
  .try-label {
    font-size: 13.5px;
    color: var(--muted);
  }
  .stepper {
    display: inline-flex;
    align-items: center;
    border: 1px solid var(--stroke);
    border-radius: 7px;
    overflow: hidden;
    height: 40px;
    background: var(--panel);
  }
  .stepper button {
    width: 36px;
    height: 100%;
    font: 600 18px var(--mono);
    color: var(--accent);
  }
  .stepper button:hover:enabled {
    background: var(--raised);
  }
  .stepper input {
    width: 52px;
    height: 100%;
    text-align: center;
    font: 600 15px var(--mono);
    color: var(--ink);
    background: var(--base);
    border-inline: 1px solid var(--rule);
    appearance: textfield;
  }
  .stepper input::-webkit-inner-spin-button,
  .stepper input::-webkit-outer-spin-button {
    appearance: none;
  }
  .live-note {
    font-size: 14px;
    line-height: 1.5;
    color: var(--body-text);
    padding: 10px 14px;
    border-radius: 7px;
    background: var(--surface);
    border: 1px solid var(--hair);
  }
  .live-note.good {
    background: #7ae4be0f;
    border-color: #7ae4be30;
  }
  .pad {
    padding: 10px 22px;
  }
  .controls {
    padding-block: 14px;
  }
  .extra-code {
    border-top: 1px solid var(--rule);
    padding-top: 4px;
  }
  .extra-code summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 0;
    font-size: 16px;
    font-weight: 590;
    color: var(--ink);
    list-style: none;
  }
  .extra-code summary::-webkit-details-marker {
    display: none;
  }
  .extra-code[open] summary :global(svg) {
    transform: rotate(180deg);
  }
  .extra-body {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding-bottom: 10px;
  }
  .extra-body > p {
    color: var(--body-text);
    font-size: 15.5px;
    line-height: 1.55;
    max-width: 66ch;
  }
  @media (max-width: 640px) {
    .sql-block,
    .orders,
    .experiments {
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
