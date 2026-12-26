<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import { untrack } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import type { Highlight } from '#lib/debugger/Highlights.ts';
  import IndexRange from '#lib/debugger/IndexRange.svelte';
  import { searchPositions } from '#lib/debugger/IndexSearch.ts';
  import type { Run } from '#lib/run/Run.ts';

  const {
    atlas,
    run,
    step,
    playing,
    pause,
    onMove,
  }: {
    readonly atlas: Atlas.Atlas;
    readonly run: Run;
    readonly step: Highlight;
    readonly playing: boolean;
    readonly pause: () => void;
    readonly onMove: (event: number) => void;
  } = $props();

  const rounds = $derived(searchPositions(atlas, run, step.call));
  let at = $state(0);
  const first = $derived(rounds[0]);
  const current = $derived(rounds[at]);

  $effect(() => {
    if (!current) return;
    const event = current.event;
    untrack(() => onMove(event));

    if (!playing || at >= rounds.length - 1) return;
    const timer = setTimeout(() => (at += 1), at === 0 ? 3500 : 1020);

    return () => clearTimeout(timer);
  });

  const move = (by: number) => {
    pause();
    at = Math.max(0, Math.min(rounds.length - 1, at + by));
  };
</script>

{#if first && current}
  <div class="label">
    <strong>mid = {current.mid}</strong>
    <div>
      <button
        onclick={() => move(-1)}
        disabled={at === 0}
        aria-label="Previous index check"
      >
        <Icon
          name="left"
          size={17}
        />
      </button>
      <span>{at + 1} of {rounds.length}</span>
      <button
        onclick={() => move(1)}
        disabled={at === rounds.length - 1}
        aria-label="Next index check"
      >
        <Icon
          name="right"
          size={17}
        />
      </button>
    </div>
  </div>
  <IndexRange
    {first}
    {current}
  />
  <p>
    The white mark is the slot Postgres checks.
    {current.high - current.low === 1
      ? 'One slot remains. It points to the next page.'
      : 'The green strip covers ' +
        (current.high - current.low) +
        ' of the ' +
        (first.high - first.low) +
        ' slots on this page.'}
  </p>
{:else}
  <strong>{step.value}</strong>
{/if}

<style>
  .label,
  .label > div,
  button {
    display: flex;
    align-items: center;
  }
  .label {
    justify-content: space-between;
    font: 13px var(--font-mono);
    color: #bfcbcd;
  }
  .label > div {
    gap: 9px;
  }
  button {
    height: 34px;
    width: 34px;
    justify-content: center;
    position: relative;
    border-radius: 50%;
    border: 1px solid #fff4;
    color: var(--accent);
  }
  button::after {
    content: '';
    position: absolute;
    inset: -5px;
  }
  button:hover {
    background: #ffffff15;
  }
  button:disabled {
    opacity: 0.42;
  }
  strong {
    font: 600 clamp(17px, 1.3vw, 23px)/1.25 var(--font-mono);
    color: var(--accent);
  }
  p {
    color: #d1d6dc;
    font-size: clamp(16px, 1.13vw, 19px);
    line-height: 1.47;
  }
  @media (width < 800px) {
    p {
      font-size: 15px;
      line-height: 1.4;
    }
    .label {
      font-size: 11px;
    }
    strong {
      font-size: 15px;
    }
  }
</style>
