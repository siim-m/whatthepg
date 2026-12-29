<script lang="ts">
  import * as Plan from '@whatthepg/trace/Plan';
  import { count, plural } from '#lib/site/Format.ts';
  import Icon from '#lib/site/Icon.svelte';
  import Differences from './Differences.svelte';
  import { repeatedIds, workOf, type Result } from './Execution.ts';
  import type { Side } from './Experiments.ts';
  import { letter, sides, type Tracer } from './Tracer.svelte.ts';

  const { tracer, explain }: { readonly tracer: Tracer; readonly explain: () => void } = $props();
  const workspace = $derived(tracer.workspace);
  const single = $derived(workspace.sandbox);
  const result = $derived(workspace.result);
  const reply = $derived(result?.run.reply);
  const set = $derived(reply?.results.at(-1));
  const plans = $derived(result?.run.plans ?? []);
  const a = $derived(workspace.results[0]);
  const b = $derived(workspace.results[1]);
  const pages = $derived(!single && workspace.scenario.key === 'pages' && workspace.comparable);
  const repeated = $derived(pages && a && b ? repeatedIds(a, b) : undefined);

  const data = $derived(
    workspace.results.map((entry) =>
      entry && !entry.run.reply.error ? workOf(entry.run) : undefined
    )
  );

  const singleStats = $derived(result && !reply?.error ? workOf(result.run) : undefined);

  const duration = (ms: number) => {
    if (!ms) return 'under 1 ms';

    if (ms < 1) return Number(ms.toPrecision(2)) + ' ms';

    if (ms < 1000) return Number(ms.toFixed(1)) + ' ms';

    return Number((ms / 1000).toFixed(2)) + ' s';
  };

  const difference = $derived.by(() => {
    if (!a?.timing || !b?.timing || a.run.reply.error || b.run.reply.error) return;

    if (a.timing.samples !== b.timing.samples) return 'Different warm-ups. Run both to compare.';
    const delta = b.timing.ms - a.timing.ms;

    if (duration(a.timing.ms) === duration(b.timing.ms) || Math.abs(delta) < 0.01)
      return 'Same time at this precision';

    return 'B took ' + duration(Math.abs(delta)) + (delta > 0 ? ' longer' : ' less');
  });

  const runLabel = (r: Result) => (r.number === 0 ? 'Saved trace' : 'Live run ' + r.number);

  const titleOf = (side: Side) => workspace.label(side, workspace.results[side]?.sql);

  const hasTime = $derived(!!(a?.run.isLive || b?.run.isLive));
  const multi = $derived((a?.statements ?? 0) > 1 || (b?.statements ?? 0) > 1);

  const time = (r: Result) => {
    if (r.timing) return duration(r.timing.ms);

    if (!r.run.isLive) return '—';

    return duration(r.run.milliseconds);
  };

  const timingNote = (r: Result) => {
    if (!r.run.isLive) return 'Saved trace. Click Run both to measure live timings.';

    if (!r.timing) return 'Includes recording.';

    const method =
      r.timing.samples > 1
        ? 'Median of three after two warm-ups'
        : 'One measurement, without warm-up';

    return method + ' · With recording ' + duration(r.run.milliseconds);
  };

  const note = $derived.by(() => {
    if (result?.run.reply.error) return 'Statement failed';

    if (workspace.changed) return 'SQL changed. Showing the previous run.';

    if (a && b && a.sql.trim() === b.sql.trim() && !single)
      return 'Same SQL on both sides. Timings can vary.';

    if (difference) return difference;

    if (a?.run.isLive && b?.run.isLive && !!a.timing !== !!b.timing)
      return (a.timing ? 'B' : 'A') + ' includes recording. Times aren’t directly comparable.';

    return '';
  });

  const showDiff = $derived(
    !single &&
      !!a &&
      !!b &&
      !a.run.reply.error &&
      !b.run.reply.error &&
      !!a.run.trace.eventCount &&
      !!b.run.trace.eventCount
  );

  const views = $derived.by(() => {
    if (single) return ['rows', 'plan'] as const;

    return showDiff
      ? (['work', 'rows', 'plan', 'diff'] as const)
      : (['work', 'rows', 'plan'] as const);
  });

  const activeView = $derived.by(() => {
    if (single && (workspace.view === 'work' || workspace.view === 'diff')) return 'rows' as const;

    if (!showDiff && workspace.view === 'diff') return 'work' as const;

    return workspace.view;
  });

  const labels = { work: 'Compare', rows: 'Rows', plan: 'Plan', diff: 'Splits' };
</script>

<section
  class="output"
  aria-label="Query results"
>
  <div class="toolbar">
    {#each views as view (view)}
      <button
        class={['tab', activeView === view && 'active']}
        aria-pressed={activeView === view}
        onclick={() => (workspace.view = view)}
      >
        {labels[view]}
        {#if view === 'rows' && set}<span class="row-total">{count(set.rowCount)}</span>{/if}
      </button>
    {/each}

    {#if !single && (activeView === 'rows' || activeView === 'plan')}
      <div
        class="side-pick"
        role="group"
        aria-label="Choose query output"
      >
        {#each sides as side (side)}
          <button
            class={['side-pill', workspace.side === side && 'picked']}
            disabled={tracer.busy}
            aria-pressed={workspace.side === side}
            onclick={() => tracer.select(side)}
          >
            <span class={['letter', side === 1 && 'b']}>{letter(side)}</span>
            <span>{titleOf(side)}</span>
          </button>
        {/each}
      </div>
    {/if}

    <span class="spacer"></span>

    {#if !single && result}
      <span
        class={['origin', result.run.isLive && 'live', workspace.changed && 'stale']}
        title={result.sql}
      >
        {workspace.changed ? 'Earlier SQL' : runLabel(result)}
      </span>
    {/if}
  </div>

  {#if single && result && singleStats}
    <div class="single-stats">
      <button
        class="stat-time"
        onclick={explain}
        title="How timing works"
      >
        {time(result)}
        <Icon
          name="info"
          size={12}
        />
      </button>
      {#if singleStats.checked !== undefined}
        <span>{plural(singleStats.checked, 'row', 'rows')} checked</span>
      {/if}
      <span>{count(result.run.totals.calls)} C calls</span>
      {#if singleStats.method}
        <span>{singleStats.method}</span>
      {/if}
    </div>
  {/if}

  {#if activeView === 'work'}
    <div class="comparison">
      <div class="matrix">
        <div class="label head">{multi ? 'Last statement' : ''}</div>
        {#each sides as side (side)}
          {const entry = $derived(workspace.results[side])}
          <button
            class={['variant', side === 1 && 'other', side === workspace.side && 'picked']}
            disabled={tracer.busy}
            onclick={() => tracer.select(side)}
            title={entry ? entry.sql : 'Trace ' + titleOf(side)}
          >
            <span class={['letter', side === 1 && 'b']}>{letter(side)}</span>
            {titleOf(side)}
            {#if entry && entry.sql !== workspace.text[side]}<span class="small">Earlier</span>{/if}
          </button>
        {/each}
        {#if hasTime}
          <button
            class="label timing"
            onclick={explain}
            title="How timing works"
          >
            Time
            <Icon
              name="info"
              size={13}
            />
          </button>
          {#each sides as side (side)}
            {const entry = $derived(workspace.results[side])}
            {#if entry}
              <div
                class={['metric', !entry.timing && 'untimed']}
                title={timingNote(entry)}
              >
                {entry.run.reply.error ? 'Error' : time(entry)}
              </div>
            {:else}
              <div class="metric blank">—</div>
            {/if}
          {/each}
        {/if}
        <div
          class="label"
          title="Total rows scanned across all scans, including filtered rows and join loops."
        >
          Rows checked
        </div>
        {#each sides as side (side)}
          {const n = $derived(data[side]?.checked)}
          <div class="metric measure">
            {#if n !== undefined}
              {#if n > 0 && data[0]?.checked !== undefined && data[1]?.checked !== undefined}
                <i
                  class={side === 1 ? 'violet' : ''}
                  style:width={
                    Math.max(
                      0,
                      (100 * n) / Math.max(1, data[0]?.checked ?? 0, data[1]?.checked ?? 0)
                    ) + '%'
                  }
                ></i>
              {/if}
              <span>{count(n)}</span>
            {:else}
              —
            {/if}
          </div>
        {/each}
        <div class="label">C calls</div>
        {#each sides as side (side)}
          {const entry = $derived(workspace.results[side])}
          <div class="metric">
            {entry && !entry.run.reply.error ? count(entry.run.totals.calls) : '—'}
          </div>
        {/each}
        <div class="label">Access method</div>
        {#each sides as side (side)}
          <div
            class="metric method"
            title={data[side]?.plan}
          >
            {data[side]?.method ?? '—'}
          </div>
        {/each}
      </div>
      {#if (repeated && !workspace.changed) || note || (result?.timing && !workspace.changed)}
        <div class="foot">
          {#if repeated && !workspace.changed}
            <button
              class="link"
              onclick={() => (workspace.view = 'rows')}
            >
              {plural(repeated.size, 'ID appears', 'IDs appear')} on both pages
              <Icon
                name="arrow"
                size={14}
              />
            </button>
          {:else if note}
            <span class={workspace.changed ? 'warn' : ''}>{note}</span>
          {:else}
            <span></span>
          {/if}
          {#if result?.timing && !workspace.changed}
            <button
              class="link extra"
              title="How timing works"
              onclick={explain}
            >
              {letter(result.side)} with recording {duration(result.run.milliseconds)}
            </button>
          {/if}
        </div>
      {/if}
    </div>
  {:else if !result}
    <div class="empty-output">
      {workspace.loading ? 'Loading…' : 'Run SQL to see results.'}
    </div>
  {:else if reply?.error}
    <div class="error">
      <strong>{reply.error.message}</strong>
      {#if reply.error.detail}<p>{reply.error.detail}</p>{/if}
      {#if reply.error.hint}<p>{reply.error.hint}</p>{/if}
      <pre>{result.run.sql}</pre>
    </div>
  {:else if activeView === 'diff' && a && b && tracer.atlas}
    <Differences
      {tracer}
      {a}
      {b}
      atlas={tracer.atlas}
    />
  {:else if activeView === 'rows'}
    {#if set && set.rows.length}
      {#key result}
        <div class="scroll">
          <table>
            <thead>
              <tr>
                {#each set.columns as col, i (i)}<th>{col.name}</th>{/each}
                {#if repeated}<th>Both pages</th>{/if}
              </tr>
            </thead>
            <tbody>
              {#each set.rows as row, i (i)}
                {const again = $derived(repeated?.has(row[0]))}
                <tr class={again ? 'repeat' : ''}>
                  {#each row as value, j (j)}
                    <td>
                      {#if value === null}<em>NULL</em>{:else}{value}{/if}
                    </td>
                  {/each}
                  {#if repeated}<td>{again ? 'Yes' : '—'}</td>{/if}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <div class="foot">
          <span>
            {set.rowCount > set.rows.length
              ? 'First ' + count(set.rows.length) + ' of '
              : ''}{plural(set.rowCount, 'row', 'rows')}{#if result.statements > 1}
              {' · Last statement only'}
            {/if}
          </span>
          {#if repeated}
            <span class="warn">{repeated.size} repeated IDs</span>
          {/if}
        </div>
      {/key}
    {:else if set?.copied.length}
      <pre class="scroll copied">{set.copied.join('')}</pre>
    {:else}
      <div class="empty-output">
        <strong>{set?.columns.length ? 'No rows returned' : (set?.tag ?? 'Done')}</strong>
        <span>
          {plural(result.statements, 'statement', 'statements')} ·
          {duration(result.run.milliseconds)} with recording
        </span>
      </div>
    {/if}
  {:else}
    {#key result}
      <div class="scroll plans">
        {#snippet node(plan: Plan.PlanNode)}
          <div class="node">
            <div class="node-top">
              <strong>{Plan.title(plan)}</strong>
              <span>
                {count(plan['Plan Rows'])} estimated{plan['Actual Rows'] === undefined
                  ? ''
                  : ' · ' + count(plan['Actual Rows']) + ' actual'}{(plan['Actual Loops'] ?? 0) > 1
                  ? ' × ' + count(plan['Actual Loops'] ?? 0)
                  : ''}
              </span>
            </div>
            {#each
              [
                'Index Cond',
                'Filter',
                'Sort Key',
                'Sort Method',
                'Rows Removed by Filter',
                'Join Filter',
                'Hash Cond',
              ] as key (key)
            }
              {#each
                Object.entries(plan).filter(([field]) => field === key) as [field, value] (field)
              }
                <code>{field} · {value}</code>
              {/each}
            {/each}
            {#each plan.Plans ?? [] as child, i (i)}{@render node(child)}{/each}
          </div>
        {/snippet}
        {#each plans as plan, i (i)}
          {@render node(plan)}
        {:else}
          <div class="empty-output">Postgres didn’t report a plan for this statement.</div>
        {/each}
      </div>
    {/key}
  {/if}
</section>

<style>
  .output {
    display: flex;
    flex-direction: column;
    background: var(--base);
    min-width: 0;
    min-height: 0;
  }
  .output > .toolbar {
    flex-shrink: 0;
    gap: 6px;
    min-height: 36px;
  }
  .row-total {
    font: 500 11px var(--mono);
    letter-spacing: -0.4px;
    color: var(--muted);
  }
  .side-pick {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    margin-left: 8px;
    padding: 2px;
    border-radius: 6px;
    background: var(--base);
    border: 1px solid var(--hair);
  }
  .side-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 26px;
    padding: 0 8px 0 4px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 560;
    color: var(--muted);
  }
  .side-pill.picked {
    background: var(--raised);
    color: var(--ink);
  }
  .single-stats {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 14px;
    padding: 8px 16px;
    background: var(--panel);
    border-bottom: 1px solid var(--hair);
    font: 500 12.5px var(--mono);
    color: var(--muted);
  }
  .stat-time {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: var(--ink);
    font: inherit;
  }
  .stat-time:hover {
    color: var(--accent);
  }
  .origin {
    display: flex;
    align-items: center;
    margin-right: 6px;
    color: var(--soft);
    font-size: 12px;
    flex-shrink: 0;
  }
  .origin.live {
    color: var(--accent);
  }
  .origin.stale {
    color: var(--gold);
  }
  .comparison {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow: auto;
  }
  .matrix {
    display: grid;
    grid-template-columns: minmax(120px, 24%) minmax(0, 1fr) minmax(0, 1fr);
    padding: 2px 16px 4px;
    font-size: 13px;
    column-gap: 14px;
  }
  .matrix > * {
    display: flex;
    align-items: center;
    min-height: 30px;
    min-width: 0;
    border-bottom: 1px solid var(--hair);
    gap: 7px;
  }
  .matrix > *:nth-last-child(-n + 3) {
    border: 0;
  }
  .label {
    color: var(--muted);
    font-weight: 450;
  }
  .label.head {
    font-size: 12px;
    color: var(--soft);
  }
  .timing:hover {
    color: var(--accent);
  }
  .metric {
    font: 500 14px/1.3 var(--mono);
    position: relative;
    letter-spacing: -0.3px;
  }
  .metric.measure i {
    background: #83d9ff1a;
    border-inline-end: 2px solid #83d9ff9c;
    position: absolute;
    inset: 14% auto 14% 0;
    transition: width 0.34s;
    box-sizing: border-box;
  }
  .metric.measure .violet {
    background: #c5abff1c;
    border-color: #c5abffb3;
  }
  .metric.measure span {
    position: relative;
    padding-left: 4px;
  }
  .metric.method,
  .untimed {
    font: 500 13.5px/1.2 var(--font-sans);
    letter-spacing: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    display: block;
    align-content: center;
  }
  .untimed {
    font-size: 12.5px;
    color: var(--muted);
  }
  .variant {
    font-size: 13.5px;
    font-weight: 600;
    justify-content: flex-start;
    letter-spacing: -0.2px;
    color: var(--muted);
    overflow: hidden;
  }
  .variant:hover,
  .variant.picked {
    color: var(--a);
  }
  .variant.other:hover,
  .variant.picked.other {
    color: var(--b);
  }
  .variant:hover .letter {
    box-shadow: 0 0 0 1px currentColor;
  }
  .small {
    font-size: 11px;
    font-weight: 480;
    color: var(--soft);
  }
  .foot {
    font-size: 12.5px;
    display: flex;
    align-items: center;
    gap: 8px;
    justify-content: space-between;
    min-height: 36px;
    background: var(--surface);
    border-top: 1px solid var(--hair);
    padding: 4px 18px;
    color: var(--muted);
  }
  .link {
    color: var(--accent);
    font-weight: 560;
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
  }
  .link:hover {
    text-decoration: underline;
  }
  .link.extra {
    font-size: 12px;
    font-weight: 460;
    color: var(--soft);
  }
  .warn {
    color: var(--gold);
  }
  .scroll,
  .error {
    overflow: auto;
    min-width: 0;
    flex: 1;
    max-height: 250px;
    overscroll-behavior: contain;
  }
  table {
    width: 100%;
    font: 12.5px/1.5 var(--mono);
    text-align: left;
    white-space: nowrap;
    border-collapse: separate;
    border-spacing: 0;
  }
  th,
  td {
    font-weight: 450;
    padding: 6px 16px;
    border-bottom: 1px solid var(--hair);
    border-right: 1px solid var(--hair);
    vertical-align: top;
  }
  th {
    position: sticky;
    top: 0;
    background: var(--panel);
    color: var(--muted);
    font-size: 12px;
  }
  em {
    color: var(--soft);
  }
  .repeat td:first-child,
  .repeat td:last-child {
    color: var(--gold);
    background: #ffd1830a;
  }
  tbody tr:hover {
    background: var(--raised);
  }
  .empty-output {
    color: var(--muted);
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 5px;
    font-size: 14px;
    flex: 1;
    min-height: 150px;
    padding: 20px;
  }
  .error,
  .plans,
  .copied {
    padding: 14px 18px;
    font-size: 13px;
    overflow-wrap: anywhere;
    line-height: 1.55;
  }
  .error strong {
    color: var(--danger);
    font-size: 15px;
  }
  .error pre {
    white-space: pre-wrap;
    color: var(--muted);
    font-size: 12px;
    margin-top: 8px;
  }
  .node + .node {
    margin-top: 8px;
  }
  .node .node {
    padding-left: 12px;
    border-left: 1px solid var(--rule);
    margin: 7px 0 0 3px;
  }
  .node-top {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 4px;
    line-height: 1.4;
  }
  .node-top strong {
    font-weight: 620;
    font-size: 14px;
  }
  .node-top span {
    color: var(--a);
    font-size: 12px;
  }
  .node code {
    display: block;
    color: var(--muted);
    font-size: 12px;
    margin-top: 3px;
  }
  @media (max-width: 860px) {
    .matrix {
      grid-template-columns: 32% minmax(0, 1fr) minmax(0, 1fr);
      padding-inline: 14px;
      font-size: 12.5px;
      column-gap: 8px;
    }
    .foot {
      padding-inline: 14px;
    }
    .side-pill span:last-child {
      display: none;
    }
    .side-pill {
      padding: 0 4px;
    }
    .link.extra {
      display: none;
    }
  }
  @media (max-width: 480px) {
    .output .toolbar {
      gap: 2px;
      padding-inline: 6px;
    }
    .output .toolbar .tab {
      font-size: 12.5px;
      padding-inline: 7px;
      gap: 4px;
    }
    .origin {
      display: none;
    }
    .metric {
      font-size: 12.5px;
    }
    .metric.untimed {
      font-size: 11px;
    }
  }
</style>
