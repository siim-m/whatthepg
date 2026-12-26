<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import { sides } from '#lib/debugger/Desk.svelte.ts';
  import { count } from '#lib/figures/Format.ts';
  import type { Experiment } from './Experiment.svelte.ts';
  import type { Analysis } from './Model.ts';

  const { demo, report }: { readonly demo: Experiment; readonly report: Analysis } = $props();
  const sample = $derived(demo.sample);
</script>

<div class="plate">
  <div class="plate-head">
    <strong>Orders checked</strong>
    <span class="spacer"></span>
    <button onclick={() => (demo.panel = 'sample')}>
      <Icon
        name="db"
        size={15}
      />Sample shop<Icon
        name="right"
        size={14}
      />
    </button>
  </div>
  <div class="orders">
    <div class="axis">
      <span>Oldest · #1</span>
      <span>Newest · #{count(sample.orders)}</span>
    </div>
    {#each sides as side (side)}
      {const stats = $derived(side === 0 ? report.left : report.right)}
      {const checked = $derived(stats.checked ?? 0)}
      <div class={['access', side === 0 ? 'first' : 'second']}>
        <div class="summary">
          <code>LIMIT {33 + side}</code>
          <span>{stats.method}</span>
          <strong>{count(checked)}</strong>
        </div>
        <div
          class="track"
          role="img"
          aria-label={
            'Checked order IDs ' +
            (side === 0
              ? '1 to ' + count(checked)
              : count(report.first) + ' to ' + count(sample.orders))
          }
        >
          <div
            class="fill"
            style:width={(100 * checked) / sample.orders + '%'}
          ></div>
        </div>
        {#if side === 0}
          <p>Read in ID order. Keep going until {stats.returned} recent orders turn up.</p>
        {:else}
          <p>
            Find all {count(checked)} recent orders by date. Sort by ID and take {stats.returned}.
          </p>
        {/if}
      </div>
    {/each}
  </div>
  <div class="plate-foot">An index is a sorted list that points to rows.</div>
</div>

<style>
  .orders {
    padding: clamp(20px, 2vw, 32px);
  }
  .axis,
  .summary {
    display: flex;
    align-items: baseline;
    gap: 14px;
  }
  .axis {
    justify-content: space-between;
    font: 480 13px var(--mono);
    color: var(--soft);
    margin-bottom: 20px;
  }
  .axis::before {
    content: '';
    flex: 1;
    height: 1px;
    align-self: center;
    background: var(--rule);
    order: 1;
  }
  .axis span:last-child {
    order: 2;
  }
  .access + .access {
    margin-top: 26px;
  }
  .summary code {
    font-size: clamp(15px, 1.2vw, 19px);
    font-weight: 600;
    letter-spacing: -0.5px;
  }
  .summary span {
    color: var(--muted);
    font-size: 15px;
  }
  .summary strong {
    font: 600 clamp(21px, 1.8vw, 30px)/1.22 var(--mono);
    letter-spacing: -1.15px;
    margin-left: auto;
  }
  .track {
    width: 100%;
    height: 15px;
    position: relative;
    background: #2c333b;
    margin: 10px 0 11px;
    border-radius: 3px;
  }
  .fill {
    background: currentColor;
    height: 100%;
    border-radius: 3px;
    transform-origin: left;
    animation: sweep 0.66s cubic-bezier(0.17, 0.61, 0.42, 1);
  }
  .second .fill {
    margin-left: auto;
    transform-origin: right;
    animation-duration: 0.35s;
  }
  @keyframes sweep {
    from {
      transform: scaleX(0);
    }
    to {
      transform: scaleX(1);
    }
  }
  p {
    font-size: 16px;
    line-height: 1.42;
    color: var(--body-text);
    letter-spacing: -0.15px;
  }
  @media (max-width: 600px) {
    .orders {
      padding: 15px 17px;
    }
    .axis {
      font-size: 12px;
      margin-bottom: 14px;
    }
    .access + .access {
      margin-top: 19px;
    }
    .summary {
      gap: 9px;
    }
    .summary span {
      font-size: 13px;
    }
    .summary strong {
      font-size: 19px;
    }
    .track {
      height: 12px;
      margin-block: 7px 8px;
    }

    p {
      font-size: 14.5px;
    }
  }
  @media (max-width: 600px) and (max-height: 740px) {
    .orders {
      padding: 11px 14px;
    }
    .axis {
      margin-bottom: 9px;
    }
    .access + .access {
      margin-top: 12px;
    }

    p {
      font-size: 14px;
      line-height: 1.34;
    }
    .track {
      height: 10px;
    }
  }
</style>
