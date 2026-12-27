<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import * as AlreadyTrue from '#lib/chapters/AlreadyTrue.ts';
  import Icon from '#lib/controls/Icon.svelte';
  import { workOf, type Result } from '#lib/debugger/Execution.ts';
  import { experiments, type Pair } from '#lib/debugger/Experiments.ts';
  import { count } from '#lib/figures/Format.ts';
  import CodeReceipt from '#lib/guide/CodeReceipt.svelte';
  import { LiveRunner } from '#lib/guide/LiveRun.svelte.ts';
  import Metadata from '#lib/guide/Metadata.svelte';
  import { getSession } from '#lib/guide/Session.svelte.ts';
  import StoryShell from '#lib/guide/StoryShell.svelte';
  import { scans } from '#lib/run/Look.ts';

  const { data } = $props();
  const session = getSession();
  const runner = new LiveRunner(session.lab);
  const scenario = experiments[4];

  onDestroy(() => {
    if (runner.busy) runner.stop();
  });

  const { baseA, baseB } = untrack(() => {
    const a = data.story.facts.measured.find((m) => m.signUps === 0 && !m.hasCondition);
    const b = data.story.facts.measured.find((m) => m.signUps === 0 && m.hasCondition);

    if (!a || !b) throw new Error('Missing Already true summary data');

    return { baseA: a, baseB: b };
  });

  let msA = $state(baseA.milliseconds);
  let msB = $state(baseB.milliseconds);
  let scansA = $state(baseA.scans);
  let scansB = $state(baseB.scans);
  let readA = $state(baseA.usersRead);
  let readB = $state(baseB.usersRead);
  let planA = $state(baseA.plan);
  let planB = $state(baseB.plan);
  let expA = $state(baseA.expected);
  let expB = $state(baseB.expected);
  let live = $state(false);
  let livePair = $state.raw<Pair<Result>>();

  let experimentNote = $state<{
    readonly title: string;
    readonly detail: string;
    readonly good: boolean;
  }>();

  const fmtMs = (ms: number) =>
    ms < 10
      ? ms.toFixed(1) + ' ms'
      : ms < 1000
        ? Math.round(ms) + ' ms'
        : (ms / 1000).toFixed(2) + ' s';

  const maxRead = $derived(Math.max(1, readA, readB));

  const runLive = async () => {
    experimentNote = undefined;
    const pair = await runner.runPair(scenario, scenario.sql, false);

    if (!pair) return;
    livePair = pair;
    live = true;
    const wA = workOf(pair[0].run);
    const wB = workOf(pair[1].run);
    msA = pair[0].timing?.ms ?? pair[0].run.milliseconds;
    msB = pair[1].timing?.ms ?? pair[1].run.milliseconds;
    scansA = wA.scans;
    scansB = wB.scans;

    if (wA.checked !== undefined) readA = wA.checked;

    if (wB.checked !== undefined) readB = wB.checked;
    planA = pair[0].run.plans[0]?.['Node Type'] ?? planA;
    planB = pair[1].run.plans[0]?.['Node Type'] ?? planB;
    expA = scans(pair[0].run).find((s) => s.Alias === 'a')?.['Plan Rows'] ?? expA;
    expB = scans(pair[1].run).find((s) => s.Alias === 'a')?.['Plan Rows'] ?? expB;
  };

  const tryStatistics = async () => {
    const res = await runner.run(async () => {
      const statsSession = {
        name: 'story-already-stats',
        setup: ['CREATE STATISTICS users_place ON city, country FROM users', 'ANALYZE users'],
      };

      await session.lab.reset(statsSession);
      runner.stage = 'Running with CREATE STATISTICS…';

      const run = await session.lab.run(statsSession, AlreadyTrue.sqlFor(true), {
        isRecorded: false,
      });

      if (run.reply.error) throw new Error(run.reply.error.message);
      const w = workOf(run);
      const expected = scans(run).find((s) => s.Alias === 'a')?.['Plan Rows'] ?? 0;

      return {
        ms: run.milliseconds,
        scans: w.scans,
        checked: w.checked ?? 0,
        plan: run.plans[0]?.['Node Type'] ?? 'Join',
        expected,
      };
    });

    if (res) {
      experimentNote = {
        title: 'With CREATE STATISTICS users_place ON city, country FROM users:',
        detail: `Estimated ${count(res.expected)} rows · ${res.plan} · ${count(res.scans)} scans · ${count(res.checked)} rows read (${fmtMs(res.ms)}).`,
        good: true,
      };
    }
  };

  const tryMoreUsers = async () => {
    const res = await runner.run(async () => {
      const setup = [1, 2, 3, 4].map((n) => AlreadyTrue.signUp(n));
      const growSession = { name: 'story-already-grow', setup: [] };
      await session.lab.reset(growSession);
      runner.stage = 'Adding 4 Reykjavik users & analyzing…';

      for (const stmt of setup) {
        const parts = await session.lab.split(growSession, stmt);

        for (const p of parts) {
          const r = await session.lab.run(growSession, p.sql, { isRecorded: false });

          if (r.reply.error) throw new Error(r.reply.error.message);
        }
      }

      runner.stage = 'Running query with 4 more users…';

      const run = await session.lab.run(growSession, AlreadyTrue.sqlFor(true), {
        isRecorded: false,
      });

      if (run.reply.error) throw new Error(run.reply.error.message);
      const w = workOf(run);
      const expected = scans(run).find((s) => s.Alias === 'a')?.['Plan Rows'] ?? 0;

      return {
        ms: run.milliseconds,
        scans: w.scans,
        checked: w.checked ?? 0,
        plan: run.plans[0]?.['Node Type'] ?? 'Join',
        expected,
      };
    });

    if (res) {
      experimentNote = {
        title: 'With 4 more Reykjavik users (and ANALYZE):',
        detail: `Estimate rises from 1 to ${count(res.expected)} rows, so Postgres charges for rescans: ${res.plan}, ${count(res.scans)} scans, ${count(res.checked)} rows read (${fmtMs(res.ms)}).`,
        good: true,
      };
    }
  };

  const handoff = (target: string) => {
    const payload = {
      preset: 'already' as const,
      side: 1 as const,
      at: target,
      fromStory: { slug: 'already', title: 'Already true' },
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
  path="already"
  title="Why adding a true WHERE condition can make Postgres 50× slower · What the PG?"
  description="Adding AND country = 'Iceland' when you already filtered city = 'Reykjavik' returns the exact same 79 rows, but turns 2 table scans into 120."
/>

<StoryShell
  slug="already"
  title="Why does adding a true condition make a query 50× slower?"
  lead="Find people in Reykjavik who share a name. Add AND a.country = 'Iceland'. Every user in Reykjavik is in Iceland, so the answer is identical, yet the query gets 50× slower."
>
  <section
    class="panel-box"
    aria-label="City only vs city and country comparison"
  >
    <div class="sql-block">
      <code><b>SELECT</b> a.email, b.email</code>
      <code><b>FROM</b> users a <b>JOIN</b> users b</code>
      <code><b>ON</b> a.name = b.name <b>AND</b> a.city = b.city <b>AND</b> a.id &lt; b.id</code>
      <code class="diff-a">− <b>WHERE</b> a.city = <i>'Reykjavik'</i>;</code>
      <code class="diff-b">
        + <b>WHERE</b> a.city = <i>'Reykjavik'</i> <b>AND</b> a.country = <i>'Iceland'</i>;
      </code>
    </div>

    <div class="compare">
      <div class="side">
        <div class="side-head">
          <span class="letter">A</span>
          <strong>City only</strong>
          <span class="plan">{planA}</span>
          <strong class="time tag-good">{fmtMs(msA)}</strong>
        </div>
        <div
          class="track"
          aria-hidden="true"
        >
          <div
            class="fill good"
            style:width={Math.max(2, (100 * readA) / maxRead) + '%'}
          ></div>
        </div>
        <div class="facts">
          <span>Expected <strong>{count(expA)}</strong> Reykjavik users</span>
          <span><strong>{count(scansA)}</strong> scans</span>
          <span><strong>{count(readA)}</strong> rows read</span>
        </div>
      </div>

      <div class="side">
        <div class="side-head">
          <span class="letter b">B</span>
          <strong>City + country</strong>
          <span class="plan">{planB}</span>
          <strong class="time tag-warn">{fmtMs(msB)}</strong>
        </div>
        <div
          class="track"
          aria-hidden="true"
        >
          <div
            class="fill warn"
            style:width={Math.max(2, (100 * readB) / maxRead) + '%'}
          ></div>
        </div>
        <div class="facts">
          <span>Expected <strong class="tag-warn">{count(expB)}</strong> user (actually 119)</span>
          <span><strong class="tag-warn">{count(scansB)}</strong> scans</span>
          <span><strong class="tag-warn">{count(readB)}</strong> rows read</span>
        </div>
      </div>
    </div>

    {#if experimentNote}
      <div
        class={['exp-banner', experimentNote.good && 'good']}
        aria-live="polite"
      >
        <strong class="tag-good">{experimentNote.title}</strong>
        {experimentNote.detail}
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
            />{live ? 'Run both again' : 'Run both live'}
          </button>
          <button
            class="cta-secondary"
            onclick={tryStatistics}
          >
            Fix with CREATE STATISTICS
          </button>
          <button
            class="cta-secondary"
            onclick={tryMoreUsers}
          >
            Add 4 Reykjavik users
          </button>
        </div>
      {/if}
    </div>
  </section>

  <section class="prose">
    <h2>Why the planner underestimates to 1 row</h2>
    <p>
      Postgres stores statistics for each column separately. It knows that <strong>1.19%</strong> of
      users live in Reykjavik and <strong>1.19%</strong> live in Iceland, but it doesn’t know those
      are the exact same people. To estimate how many match both, it multiplies:
      <code>0.0119 × 0.0119 = 0.00014161</code>. Out of 10,000 users, that is <strong>1.4</strong>,
      which rounds down to <strong>1 row</strong>.
    </p>
    <p>
      When Postgres expects 1 outer row, a <strong>Nested Loop</strong> looks cheapest because the
      cost formula skips rescan costs whenever <code>outer_path_rows &lt;= 1</code>. When 119 rows
      match, Postgres runs the inner scan <strong>119 times</strong>.
    </p>
    <p>
      The real fix is telling Postgres that the two columns belong together with
      <code>CREATE STATISTICS users_place ON city, country FROM users</code> followed by
      <code>ANALYZE users</code>.
    </p>
  </section>

  <CodeReceipt
    excerpt={data.story.loopExcerpt}
    traceHref="trace?preset=already&side=1&at=initial_cost_nestloop:3432"
    onTrace={() => handoff('initial_cost_nestloop:3432')}
    note="With city only, outer_path_rows is 119, so Postgres adds the cost of 118 rescans and chooses a Merge Join. With city + country, outer_path_rows collapses to 1, skipping the rescan penalty."
  />

  <details class="extra-code">
    <summary>
      Where Postgres multiplied the probabilities (clausesel.c:255)
      <Icon
        name="down"
        size={17}
      />
    </summary>
    <div class="extra-body">
      <p>
        Earlier in planning, <code>clauselist_selectivity_ext()</code> combines multiple
        <code>WHERE</code> filters by multiplying their selectivities, turning
        <code>0.0119</code> into <code>0.00014161</code>.
      </p>
      <CodeReceipt
        excerpt={data.story.multiplyExcerpt}
        secondary
        traceHref="trace?preset=already&side=1&at=clauselist_selectivity_ext:255"
        onTrace={() => handoff('clauselist_selectivity_ext:255')}
      />
    </div>
  </details>
</StoryShell>

<style>
  .sql-block {
    padding: 16px 22px;
    background: var(--base);
    border-bottom: 1px solid var(--hair);
    font: 500 14px/1.75 var(--mono);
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
  .compare {
    padding: 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .side-head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 10px;
  }
  .side-head strong {
    font-size: 15px;
    font-weight: 620;
    color: var(--ink);
  }
  .side-head .plan {
    font-size: 13.5px;
    color: var(--soft);
  }
  .side-head .time {
    margin-left: auto;
    font: 650 16px var(--mono);
  }
  .track {
    height: 12px;
    background: var(--raised);
    border-radius: 3px;
    margin-top: 9px;
    overflow: hidden;
  }
  .fill {
    height: 100%;
    border-radius: 3px;
  }
  .fill.good {
    background: var(--accent);
  }
  .fill.warn {
    background: var(--warn);
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
    margin-top: 8px;
    font-size: 13.5px;
    color: var(--muted);
  }
  .facts strong {
    color: var(--ink);
    font-family: var(--mono);
    font-weight: 600;
  }
  .exp-banner {
    padding: 13px 22px;
    border-top: 1px solid var(--hair);
    background: var(--surface);
    font-size: 14.5px;
    line-height: 1.5;
    color: var(--body-text);
  }
  .exp-banner.good {
    background: #7ae4be0f;
  }
  .exp-banner strong {
    display: block;
    margin-bottom: 3px;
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
    .compare {
      padding-inline: 15px;
    }
    .diff-a,
    .diff-b {
      margin-inline: -15px;
      padding-inline: 15px;
    }
    .sql-block {
      font-size: 12px;
    }
  }
</style>
