<script lang="ts">
  import type * as Atlas from '@whatthepg/trace/Atlas';
  import { onMount, untrack } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import { count } from '#lib/figures/Format.ts';
  import { letter, sides, type Desk } from './Desk.svelte.ts';
  import type { Result } from './Execution.ts';
  import type { Name, Side } from './Experiments.ts';
  import Notes from './Notes.svelte';
  import { Reel } from './Reel.svelte.ts';
  import Source from './Source.svelte';
  import Stops from './Stops.svelte';
  import Timeline from './Timeline.svelte';

  const {
    desk,
    atlas,
    result,
    name,
    explain,
  }: {
    readonly desk: Desk;
    readonly atlas: Atlas.Atlas;
    readonly result: Result;
    readonly name: Name;
    readonly explain: () => void;
  } = $props();

  const reel = untrack(() => new Reel(desk.lab, atlas, result, name));

  const sheet = untrack(() => desk.sheet);
  let region = $state.raw<HTMLElement>();
  let reveal = $state<number>();

  onMount(() => {
    if (desk.names) {
      const prior = desk.positions.get(reel.result);

      if (prior !== undefined && desk.target?.result !== reel.result) reel.seek(prior);
    }

    return reel.load(sheet.highlight);
  });

  $effect(() => {
    if (reel.ready && reel.manual) {
      sheet.highlight = reel.stop?.label ?? '';

      if (desk.names) desk.positions.set(reel.result, reel.event);
    }
  });

  let shown = false;

  $effect(() => {
    if (!reel.ready || shown) return;
    shown = true;

    if (desk.names && !desk.target && innerWidth <= 860) reveal = reel.event;
  });

  $effect(() => {
    const target = desk.target;

    if (!reel.ready || !target || target.result !== reel.result) return;
    reel.seek(target.event);
    desk.target = undefined;

    const element = region;

    if (!element || innerWidth > 860) return;

    if (desk.names) {
      reveal = target.event;
    } else {
      element.scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    }
  });

  $effect(() => {
    const element = region;

    if (reveal === undefined || !element || !reel.loaded || reel.event !== reveal) return;

    const frame = requestAnimationFrame(() => {
      const current = element.querySelector('.line.current');
      const bottom = current?.getBoundingClientRect().bottom ?? 0;
      const top = element.getBoundingClientRect().top;
      const distance = Math.max(top - 55, bottom - innerHeight + 40);
      window.scrollBy({ top: distance, behavior: 'instant' });
      reveal = undefined;
    });

    return () => cancelAnimationFrame(frame);
  });

  const switchSide = (side: Side) => {
    if (desk.busy || sheet.side === side) return;

    if (reel.stop) sheet.highlight = reel.stop.label;
    desk.select(side);
  };

  const shortcut = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey || !reel.ready || document.querySelector('dialog[open]'))
      return;

    if (e.key === 'Escape' && reel.expanded) {
      reel.expand(false);

      return;
    }

    const target = e.target;

    if (
      target instanceof HTMLElement &&
      target.closest('input,textarea,select,summary,[contenteditable]')
    )
      return;

    const step = e.shiftKey || reel.expanded;

    if (e.key === 'ArrowRight') reel.seek(step ? reel.nextLine : reel.nextStop);
    else if (e.key === 'ArrowLeft') reel.seek(step ? reel.previousLine : reel.previousStop);
    else return;
    e.preventDefault();
  };
</script>

<svelte:window onkeydown={shortcut} />

<div
  class="recording"
  bind:this={region}
>
  <div
    class="trace-head"
    inert={reel.expanded}
  >
    {#if !sheet.sandbox}
      <div
        class="trace-switch"
        role="group"
        aria-label="Choose query trace"
      >
        <span class="trace-label">Tracing</span>
        {#each sides as side (side)}
          <button
            class={['side-btn', sheet.side === side && 'active', side === 1 && 'b']}
            disabled={desk.busy || !sheet.results[side]}
            aria-pressed={sheet.side === side}
            onclick={() => switchSide(side)}
          >
            <span class={['letter', side === 1 && 'b']}>{letter(side)}</span>
            <span>{sheet.label(side, sheet.results[side]?.sql)}</span>
          </button>
        {/each}
      </div>
    {:else}
      <strong class="trace-title">C Trace</strong>
    {/if}

    <span class="spacer"></span>

    <div class="controls">
      <button
        class="quiet step-btn"
        title="Previous highlight (←)"
        aria-label="Previous highlight"
        disabled={reel.previousStop === undefined}
        onclick={() => reel.seek(reel.previousStop)}
      >
        <Icon
          name="left"
          size={15}
        /><span>Prev</span>
      </button>
      <span class="step-count">
        {#if reel.stop}
          {reel.number + 1} / {reel.stops.length}
        {:else}
          #{count(reel.event + 1)}
        {/if}
      </span>
      <button
        class="quiet step-btn"
        title="Next highlight (→)"
        aria-label="Next highlight"
        disabled={reel.nextStop === undefined}
        onclick={() => reel.seek(reel.nextStop)}
      >
        <span>Next</span><Icon
          name="right"
          size={15}
        />
      </button>
      <button
        class="square help-btn"
        title="How to read this recording"
        aria-label="How to read this recording"
        onclick={explain}
      >
        <Icon
          name="info"
          size={15}
        />
      </button>
    </div>
  </div>

  <div
    class="timeline-wrap"
    inert={reel.expanded}
  >
    <Timeline {reel} />
  </div>

  <div class="inspection">
    <Stops {reel} />
    <div class="stage">
      <Notes
        {reel}
        {desk}
      />
      <Source {reel} />
    </div>
  </div>
</div>

<style>
  .recording {
    display: flex;
    flex-direction: column;
    min-height: 0;
    flex: 1;
  }
  .trace-head {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 5px 14px;
    min-height: 42px;
    background: #12171c;
    border-bottom: 1px solid var(--hair);
    flex: none;
    flex-wrap: wrap;
  }
  .trace-title {
    font-size: 14px;
    font-weight: 620;
    color: var(--ink);
  }
  .trace-switch {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .trace-label {
    font-size: 12.5px;
    color: var(--soft);
    margin-right: 2px;
  }
  .side-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 32px;
    padding: 0 10px 0 6px;
    border-radius: 7px;
    border: 1px solid transparent;
    background: var(--surface);
    color: var(--muted);
    font-size: 13px;
    font-weight: 560;
    line-height: 1;
  }
  .side-btn:hover:enabled {
    color: var(--ink);
    background: var(--raised);
  }
  .side-btn.active {
    background: var(--raised);
    border-color: #83d9ff55;
    color: var(--ink);
  }
  .side-btn.active.b {
    border-color: #c5abff55;
  }
  .controls {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .controls .help-btn {
    color: var(--soft);
  }
  .step-btn {
    height: 30px;
    min-height: 30px;
    padding: 0 9px;
    gap: 4px;
    border-radius: 6px;
    background: var(--surface);
    border: 1px solid var(--hair);
    color: var(--ink);
    font-size: 13px;
    font-weight: 560;
    line-height: 1;
  }
  .step-btn:enabled:hover {
    border-color: var(--rule);
    background: var(--raised);
  }
  .step-count {
    font: 500 12.5px var(--mono);
    color: var(--muted);
    padding: 0 4px;
    white-space: nowrap;
  }
  .timeline-wrap {
    background: #12171c;
    border-bottom: 1px solid var(--rule);
    flex: none;
  }
  .inspection {
    display: grid;
    grid-template-columns: clamp(220px, 21vw, 272px) minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    min-height: 0;
    flex: 1;
  }
  .stage {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  @media (max-width: 860px) {
    .trace-head {
      padding: 8px 12px;
      gap: 8px;
    }
    .trace-label {
      display: none;
    }
    .inspection {
      display: flex;
      flex-direction: column;
    }
    .stage {
      flex: none;
    }
  }
  @media (max-width: 460px) {
    .trace-head .spacer {
      display: none;
    }
    .controls {
      margin-left: auto;
    }
    .trace-switch ~ .controls {
      width: 100%;
    }
    .trace-switch ~ .controls .help-btn {
      margin-left: auto;
    }
  }
</style>
