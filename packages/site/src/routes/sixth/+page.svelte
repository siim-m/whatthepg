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

  interface StepPoint {
    readonly runNumber: number;
    readonly ms: number;
    readonly pages: number;
    readonly index: string;
    readonly counter: number;
  }

  const steps: readonly StepPoint[] = untrack(() =>
    data.story.facts.executions.slice(0, 6).map((item, i) => ({
      runNumber: i + 1,
      ms: item.milliseconds,
      pages: item.pages,
      index: item.index,
      counter: item.counter,
    }))
  );

  let active = $state(5);

  const fmtMs = (ms: number) =>
    ms < 0.1 ? '<0.1 ms' : ms < 10 ? ms.toFixed(1) + ' ms' : Math.round(ms) + ' ms';

  const maxPages = Math.max(1, ...steps.map((s) => s.pages));
  const current = $derived(steps[active] ?? steps[0]);
  const traceHref = 'trace?preset=sixth&side=1&at=choose_custom_plan:1212';

  const handoff = () => {
    session.prepareTrace({
      preset: 'sixth',
      side: 1,
      at: 'choose_custom_plan:1212',
      fromStory: { slug: 'sixth', title: 'The 6th run' },
    });
  };
</script>

<Metadata
  address={data.address}
  path="sixth"
  title="Why the exact same Postgres query slows down on the 6th run · What the PG?"
  description="Run a prepared statement six times in PostgreSQL 19. Five runs touch 2 pages. The sixth scans 1,098 pages because of a hardcoded 5 in plancache.c."
/>

<StoryShell
  slug="sixth"
  title="Why does the exact same query slow down on the 6th run?"
  lead="A prepared statement with the same parameter takes under a millisecond five times in a row. On run six, it scans the whole table."
>
  <section
    class="panel-box"
    aria-label="Six executions of the same prepared statement"
  >
    <div class="sql-block">
      <code><b>PREPARE</b> recent(text) <b>AS</b></code>
      <code><b>SELECT</b> * <b>FROM</b> orders <b>WHERE</b> status = <i>$1</i></code>
      <code><b>ORDER BY</b> placed_at <b>DESC LIMIT</b> 10;</code>
      <code class="exec"><b>EXECUTE</b> recent(<i>'cancelled'</i>);</code>
    </div>

    <div
      class="runs"
      role="group"
      aria-label="Inspect execution 1 through 6"
    >
      {#each steps as item, idx (item.runNumber)}
        {const isCliff = $derived(item.pages > 50)}
        <button
          class={['run-bar', idx === active && 'active', isCliff && 'cliff']}
          aria-pressed={idx === active}
          onclick={() => (active = idx)}
        >
          <span class="run-num">Run {item.runNumber}</span>
          <span class="bar-track">
            <span
              class="bar-fill"
              style:width={Math.max(2, (100 * item.pages) / maxPages) + '%'}
            ></span>
          </span>
          <span class="run-stats">
            <strong>{count(item.pages)} pages</strong>
            <span>{fmtMs(item.ms)}</span>
          </span>
        </button>
      {/each}
    </div>

    {#if current}
      <div
        class="detail-strip"
        aria-live="polite"
      >
        <div>
          <span>Execution</span>
          <strong>Run {current.runNumber}</strong>
        </div>
        <div>
          <span>num_custom_plans</span>
          <code class={current.counter >= 5 ? 'tag-warn' : 'tag-a'}>
            {current.counter} {current.counter < 5 ? '< 5 (custom plan)' : '≥ 5 (tries generic)'}
          </code>
        </div>
        <div>
          <span>Index chosen</span>
          <code class={current.pages > 50 ? 'tag-warn' : 'tag-good'}>{current.index}</code>
        </div>
      </div>
    {/if}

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
    <h2>Why run six changes plans</h2>
    <p>
      Many database drivers turn parameterized queries into prepared statements. To avoid
      re-planning every call, Postgres builds five tailored plans using your parameter values and
      averages their estimated costs.
    </p>
    <p>
      In this table, zero rows have status <code>'cancelled'</code>. The tailored plan knows that
      from table statistics, checks <code>orders_status_idx</code>, and stops after
      <strong>2 pages</strong>. On run six, Postgres prices a generic plan that doesn’t know the
      status value. Assuming all {data.story.facts.statuses} statuses are equally common, it thinks
      walking backwards from the newest order will find 10 matches right away. Instead it scans all
      <strong>100,000 rows</strong> and never finds one.
    </p>
    <p>
      Postgres compares estimated costs, not actual runtime. A pooled connection can stay on the
      slow plan indefinitely. If a query is fast in <code>psql</code> and slow in your app, test
      <code>SET plan_cache_mode = force_custom_plan</code>.
    </p>
  </section>

  <CodeReceipt
    excerpt={data.story.excerpt}
    {traceHref}
    onTrace={handoff}
    note="Line 1211 notes that 5 is arbitrary. On runs 1–5 this check returns true and skips the generic plan. On run 6 Postgres prices a generic plan (2.13) against the custom average plus planning overhead (13.33) and caches the generic plan."
  />
</StoryShell>

<style>
  .sql-block {
    padding: 18px 22px;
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
  .sql-block .exec {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid var(--hair);
  }
  .sql-block b {
    color: var(--keyword);
    font-weight: 550;
  }
  .sql-block i {
    color: var(--gold);
    font-style: normal;
  }
  .runs {
    display: flex;
    flex-direction: column;
    padding: 12px 16px;
    gap: 5px;
  }
  .run-bar {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr) 170px;
    align-items: center;
    gap: 14px;
    padding: 9px 12px;
    border-radius: 7px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--body-text);
    text-align: left;
  }
  .run-bar:hover {
    background: var(--surface);
  }
  .run-bar.active {
    background: var(--surface);
    border-color: var(--stroke);
    color: var(--ink);
  }
  .run-bar.cliff.active {
    border-color: var(--warn);
  }
  .run-num {
    font: 600 13.5px var(--mono);
    color: var(--ink);
  }
  .bar-track {
    height: 11px;
    background: var(--raised);
    border-radius: 3px;
    overflow: hidden;
  }
  .bar-fill {
    display: block;
    height: 100%;
    border-radius: 3px;
    background: var(--a);
  }
  .run-bar.cliff .bar-fill {
    background: var(--warn);
  }
  .run-stats {
    display: flex;
    justify-content: flex-end;
    align-items: baseline;
    gap: 10px;
    font: 500 13.5px var(--mono);
  }
  .run-stats strong {
    color: var(--ink);
  }
  .run-bar.cliff .run-stats strong {
    color: var(--warn);
  }
  .run-stats span {
    color: var(--soft);
    min-width: 56px;
    text-align: right;
  }
  .detail-strip {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    border-top: 1px solid var(--hair);
    background: var(--base);
  }
  .detail-strip div {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 13px 20px;
  }
  .detail-strip div + div {
    border-left: 1px solid var(--hair);
  }
  .detail-strip span {
    font-size: 12px;
    color: var(--soft);
  }
  .detail-strip strong,
  .detail-strip code {
    font: 600 13.5px var(--mono);
  }
  .controls {
    padding-block: 14px;
  }
  @media (max-width: 680px) {
    .sql-block {
      padding: 14px 15px;
      font-size: 12.5px;
    }
    .runs {
      padding: 10px;
    }
    .run-bar {
      grid-template-columns: 52px minmax(0, 1fr) 130px;
      gap: 8px;
      padding: 8px;
    }
    .run-stats {
      font-size: 12px;
      gap: 6px;
    }
    .run-stats span {
      min-width: 44px;
    }
    .detail-strip {
      grid-template-columns: minmax(0, 1fr);
    }
    .detail-strip div {
      padding: 10px 15px;
    }
    .detail-strip div + div {
      border-left: none;
      border-top: 1px solid var(--hair);
    }
  }
</style>
