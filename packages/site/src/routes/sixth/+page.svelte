<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import * as Prepared from '#lib/chapters/SixthRun.ts';
  import Icon from '#lib/controls/Icon.svelte';
  import { workOf, type Result } from '#lib/debugger/Execution.ts';
  import { experiments, type Pair } from '#lib/debugger/Experiments.ts';
  import { count } from '#lib/figures/Format.ts';
  import CodeReceipt from '#lib/guide/CodeReceipt.svelte';
  import { LiveRunner } from '#lib/guide/LiveRun.svelte.ts';
  import Metadata from '#lib/guide/Metadata.svelte';
  import { getSession } from '#lib/guide/Session.svelte.ts';
  import StoryShell from '#lib/guide/StoryShell.svelte';
  import { pages as pagesOf } from '#lib/run/Run.ts';

  const { data } = $props();
  const session = getSession();
  const runner = new LiveRunner(session.lab);
  const scenario = experiments[3];

  onDestroy(() => {
    if (runner.busy) runner.stop();
  });

  interface StepPoint {
    readonly runNumber: number;
    readonly ms: number;
    readonly pages: number;
    readonly index: string;
    readonly counter: number;
  }

  const initialSteps: readonly StepPoint[] = untrack(() =>
    data.story.facts.executions.slice(0, 6).map((item, i) => ({
      runNumber: i + 1,
      ms: item.milliseconds,
      pages: item.pages,
      index: item.index,
      counter: item.counter,
    }))
  );

  let steps = $state<readonly StepPoint[]>(initialSteps);
  let active = $state(5);
  let live = $state(false);
  let livePair = $state.raw<Pair<Result>>();

  let forcedFix = $state<{
    readonly ms: number;
    readonly pages: number;
    readonly method: string;
  }>();

  const fmtMs = (ms: number) =>
    ms < 0.1 ? '<0.1 ms' : ms < 10 ? ms.toFixed(1) + ' ms' : Math.round(ms) + ' ms';

  const maxPages = $derived(Math.max(1, ...steps.map((s) => s.pages)));
  const current = $derived(steps[active] ?? steps[0]);

  const indexNameOf = new Map([
    ['Status index', 'orders_status_idx'],
    ['Date index', 'orders_placed_at_idx'],
  ]);

  const runLive = async () => {
    forcedFix = undefined;

    const outcome = await runner.run(async (_atlas, task) => {
      const preparedSession = { name: 'story-sixth-live', setup: [Prepared.prepareSql] };
      await session.lab.reset(preparedSession);

      await session.lab.run(
        preparedSession,
        "SELECT * FROM orders WHERE status = 'cancelled' ORDER BY placed_at DESC LIMIT 10",
        { isRecorded: false }
      );

      const collected: StepPoint[] = [];

      for (let i = 0; i < 6; i += 1) {
        runner.stage = `Running execution ${i + 1} of 6…`;
        const run = await session.lab.run(preparedSession, Prepared.sql, { isRecorded: false });

        if (run.reply.error) throw new Error(run.reply.error.message);
        const work = workOf(run);
        const idx = indexNameOf.get(work.method) ?? work.method;

        collected.push({
          runNumber: i + 1,
          ms: run.milliseconds,
          pages: pagesOf(run),
          index: idx,
          counter: Math.min(i, 5),
        });
      }

      runner.stage = 'Recording Run 5 & Run 6…';
      const r5 = await runner.runOne(scenario, 0, scenario.sql[0], task, false);
      const r6 = await runner.runOne(scenario, 1, scenario.sql[1], task, false);

      return { collected, pair: [r5, r6] as const };
    });

    if (outcome) {
      steps = outcome.collected;
      livePair = outcome.pair;
      live = true;
      active = 5;
    }
  };

  const tryForceCustom = async () => {
    const outcome = await runner.run(async () => {
      const fixedSession = {
        name: 'story-sixth-fix',
        setup: ['SET plan_cache_mode = force_custom_plan', Prepared.prepareSql],
      };

      await session.lab.reset(fixedSession);
      runner.stage = 'Running 6 executions with force_custom_plan…';
      let lastRun;

      for (let i = 0; i < 6; i += 1) {
        lastRun = await session.lab.run(fixedSession, Prepared.sql, { isRecorded: false });

        if (lastRun.reply.error) throw new Error(lastRun.reply.error.message);
      }

      if (!lastRun) return undefined;

      return {
        ms: lastRun.milliseconds,
        pages: pagesOf(lastRun),
        method: workOf(lastRun).method,
      };
    });

    if (outcome) forcedFix = outcome;
  };

  const handoff = (target: string) => {
    const payload = {
      preset: 'sixth' as const,
      side: 1 as const,
      at: target,
      fromStory: { slug: 'sixth', title: 'The 6th run' },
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

    {#if forcedFix}
      <div
        class="fix-banner"
        aria-live="polite"
      >
        <strong class="tag-good">With SET plan_cache_mode = force_custom_plan:</strong>
        Run 6 stays on <code>{forcedFix.method}</code> ·
        <strong>{count(forcedFix.pages)} pages</strong> ({fmtMs(forcedFix.ms)}).
      </div>
    {/if}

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
            onclick={runLive}
          >
            <Icon
              name="play"
              size={14}
            />{live ? 'Run 1–6 again' : 'Run 1–6 live'}
          </button>
          <button
            class="cta-secondary"
            onclick={tryForceCustom}
          >
            Try force_custom_plan
          </button>
        </div>
      {/if}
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
      In this shop, zero orders have ever been <code>'cancelled'</code>. The tailored plan knows
      that from table statistics, checks <code>orders_status_idx</code>, and stops after
      <strong>2 pages</strong>. On run six, Postgres prices a generic plan that doesn’t know the
      status value. Assuming all {data.story.facts.statuses} statuses are equally common, it thinks
      walking backwards from the newest order will find 10 matches right away. Instead it scans all
      <strong>100,000 orders</strong> and never finds one.
    </p>
    <p>
      Postgres compares estimated costs, not actual runtime. A pooled connection can stay on the
      slow plan indefinitely. If a query is fast in <code>psql</code> and slow in your app, test
      <code>SET plan_cache_mode = force_custom_plan</code>.
    </p>
  </section>

  <CodeReceipt
    excerpt={data.story.excerpt}
    traceHref="trace?preset=sixth&side=1&at=choose_custom_plan:1212"
    onTrace={() => handoff('choose_custom_plan:1212')}
    note="Line 1211 notes that 5 is arbitrary. On runs 1–5 this check returns true and skips the generic plan."
  />

  <details class="extra-code">
    <summary>
      How the generic plan wins on line 1227
      <Icon
        name="down"
        size={17}
      />
    </summary>
    <div class="extra-body">
      <p>
        Once <code>num_custom_plans</code> hits 5, Postgres compares the estimated cost of the
        generic plan (<code>2.13</code>) against the average cost of the 5 custom plans plus
        planning overhead (<code>13.33</code>). The generic plan looks cheaper on paper, so Postgres
        caches it.
      </p>
      <CodeReceipt
        excerpt={data.story.costExcerpt}
        secondary
        traceHref="trace?preset=sixth&side=1&at=choose_custom_plan:1227"
        onTrace={() => handoff('choose_custom_plan:1227')}
      />
    </div>
  </details>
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
    transition: width 0.25s ease-out;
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
  .fix-banner {
    padding: 13px 20px;
    border-top: 1px solid var(--hair);
    background: #7ae4be0f;
    font-size: 14.5px;
    line-height: 1.5;
    color: var(--body-text);
  }
  .fix-banner strong {
    font-weight: 620;
  }
  .fix-banner code {
    color: var(--ink);
  }
  .pad {
    padding: 10px 20px;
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
  @media (max-width: 680px) {
    .sql-block {
      padding: 14px 15px;
      font-size: 12.5px;
    }
    .runs {
      padding: 10px 10px;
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
