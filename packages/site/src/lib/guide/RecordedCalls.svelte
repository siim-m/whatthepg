<script lang="ts">
  import { count } from '#lib/figures/Format.ts';
  import type { TraceChart } from './TraceChart.ts';

  const {
    chart,
    interactive = false,
    compact = false,
    limit = 34,
    decision,
  }: {
    readonly chart: TraceChart;
    readonly interactive?: boolean;
    readonly compact?: boolean;
    readonly limit?: number;
    readonly decision?: number;
  } = $props();

  const labels = new Map([
    [
      'Parse',
      {
        title: 'Read SQL',
        color: '#f9ba88',
        description:
          'Postgres reads the words and punctuation. It checks that they form a SQL statement.',
      },
    ],
    [
      'Analyze',
      {
        title: 'Check',
        color: '#88c5fa',
        description:
          'It finds the orders table and works out which columns, types and comparisons the words refer to.',
      },
    ],
    [
      'Plan',
      {
        title: 'Plan',
        color: '#bc9bf4',
        description:
          'It considers ways to find the rows, estimates their cost and chooses a query plan.',
      },
    ],
    [
      'Execute',
      {
        title: 'Run',
        color: '#7ae4be',
        description:
          'It follows the plan. For this query it finds the recent orders, sorts them by ID and returns 34 rows.',
      },
    ],
  ]);

  let active = $state('Plan');
  const stage = $derived(chart.parts.find((part) => part.name === active));

  const selectAt = (e: PointerEvent) => {
    if (!interactive || !(e.currentTarget instanceof SVGElement)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const event = (chart.events * (e.clientX - rect.left)) / rect.width;
    const hit = chart.parts.find((p) => p.from <= event && p.to > event);

    if (hit) active = hit.name;
  };
</script>

<div class={['calls', interactive && 'detailed', compact && 'compact']}>
  <svg
    class="trace"
    role="img"
    aria-label={
      'Function calls in a saved run of LIMIT ' +
      limit +
      ', from reading the SQL to returning the result'
    }
    viewBox={'0 0 ' + chart.width + ' ' + chart.height}
    preserveAspectRatio="none"
    onpointerdown={selectAt}
  >
    {#each chart.parts as part (part.name)}
      <path
        d={part.path}
        class={interactive && active !== part.name ? 'dim' : ''}
        stroke={labels.get(part.name)?.color}
        stroke-width="4.25"
        fill="none"
      />
    {/each}
    {#if stage && active === 'Plan' && decision !== undefined}
      {const at = $derived((chart.width * decision) / chart.events)}
      <path
        d={'M' + at + ' 0V' + chart.height}
        stroke="var(--gold)"
        stroke-width="2.6"
      />
      <path
        d={'M' + (at - 9) + ' 0h18l-9 13Z'}
        fill="var(--gold)"
      />
    {/if}
  </svg>
  {#if !compact}
    <div class="legend">
      {#each chart.parts as part (part.name)}
        {const label = $derived(labels.get(part.name))}
        {#if interactive}
          <button
            aria-pressed={active === part.name}
            style:--tone={label?.color}
            onclick={() => (active = part.name)}
          >
            {label?.title}
          </button>
        {:else}
          <span style:--tone={label?.color}>{label?.title}</span>
        {/if}
      {/each}
    </div>
  {/if}
  {#if interactive && stage}
    <div
      class="readout"
      aria-live="polite"
    >
      <strong>
        {labels.get(active)?.title} · Events {count(stage.from + 1)}–{count(stage.to)}
      </strong>
      <p>
        {labels.get(active)?.description}
        {#if active === 'Plan' && decision !== undefined}
          The marker shows <a href="#decision">the comparison at event {count(decision + 1)}</a>.
        {/if}
      </p>
    </div>
  {/if}
</div>

<style>
  .trace {
    width: 100%;
    height: auto;
    aspect-ratio: 3.85;
    overflow: visible;
    display: block;
  }
  .detailed .trace {
    cursor: crosshair;
    aspect-ratio: 3.55;
  }
  .trace path {
    transition: opacity 0.2s ease-out;
  }
  .dim {
    opacity: 0.22;
  }
  .legend {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    padding-top: 13px;
    border-top: 1px solid var(--rule);
  }
  .legend > * {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    color: var(--muted);
    font: 500 14px/1.25 var(--font-sans);
    letter-spacing: -0.15px;
    white-space: nowrap;
  }
  .legend > *::before {
    content: '';
    display: block;
    width: 8px;
    height: 8px;
    border-radius: 2px;
    background: var(--tone);
  }
  .legend button {
    min-height: 44px;
    font-size: 16px;
    flex: 1;
    border-radius: 5px;
  }
  .legend button[aria-pressed='true'] {
    color: var(--tone);
    background: color-mix(in srgb, var(--tone) 10%, transparent);
  }
  .legend button:hover {
    color: var(--ink);
  }
  .readout {
    border-top: 1px solid var(--rule);
    padding: 19px 0 0;
    font-size: 16px;
    line-height: 1.55;
    min-height: 128px;
    margin-top: 13px;
  }
  .readout strong {
    font-weight: 620;
    letter-spacing: -0.2px;
    color: var(--ink);
  }
  .readout p {
    margin-top: 5px;
    color: var(--body-text);
  }
  .readout a {
    color: var(--accent);
    text-underline-offset: 3px;
    text-decoration-color: #7ae4be77;
  }
  .readout a:hover {
    text-decoration-color: currentColor;
  }
  @media (max-width: 600px) {
    .legend {
      gap: 3px;
      padding-top: 9px;
    }
    .legend > * {
      font-size: 13px;
      gap: 5px;
    }
    .legend button {
      font-size: 14px;
    }
    .legend > *::before {
      width: 6px;
      height: 6px;
    }
    .trace,
    .detailed .trace {
      aspect-ratio: 3.1;
    }
    .readout {
      font-size: 15px;
      min-height: 150px;
      padding-top: 13px;
      margin-top: 9px;
    }
  }
  @media (max-width: 380px) {
    .legend button {
      font-size: 13px;
      padding: 2px 4px;
    }
    .legend button::before {
      display: none;
    }
  }
  .compact .trace {
    aspect-ratio: auto;
    height: var(--graph-height, 76px);
  }
</style>
