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
    blocked,
    explain,
  }: {
    readonly desk: Desk;
    readonly atlas: Atlas.Atlas;
    readonly result: Result;
    readonly name: Name;
    readonly blocked: boolean;
    readonly explain: () => void;
  } = $props();

  const reel = untrack(() => new Reel(desk.lab, atlas, result, name));
  const highlights = $derived(reel.playing === 'highlights');
  const speeds = [0.5, 1, 1.5, 2, 4];

  const sheet = untrack(() => desk.sheet);
  let region = $state.raw<HTMLElement>();
  let reveal = $state<number>();

  onMount(() => {
    reel.speed = desk.speed;

    if (desk.names) {
      const prior = desk.positions.get(reel.result);

      if (prior !== undefined && desk.target?.result !== reel.result) reel.seek(prior);
    }

    const play = desk.playOnOpen && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    desk.playOnOpen = false;

    return reel.load(sheet.highlight, play);
  });

  $effect(() => {
    desk.speed = reel.speed;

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

  const watch = (action: 'previous' | 'next' | 'play') => {
    const pausing = action === 'play' && highlights;

    if (action === 'play') reel.toggle('highlights');
    else reel.seek(action === 'previous' ? reel.previousStop : reel.nextStop);

    if (pausing || !region || innerWidth > 860) return;
    const top = region.getBoundingClientRect().top;

    if (top <= (desk.names ? 58 : 36) && top >= -95) return;
    window.scrollBy({
      top: top - (innerHeight < 720 ? -78 : 0) - (desk.names ? 55 : 0),
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  };

  $effect(() => {
    if (desk.busy || blocked) reel.playing = undefined;
  });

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
    else if (e.key === ' ' && !(target instanceof HTMLElement && target.closest('button')))
      reel.toggle(reel.expanded ? 'lines' : 'highlights');
    else return;
    e.preventDefault();
  };
</script>

<svelte:window onkeydown={shortcut} />
<svelte:document
  onvisibilitychange={() => {
    if (document.hidden) reel.playing = undefined;
  }}
/>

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
        class="square"
        title="Previous highlight (←)"
        aria-label="Previous highlight"
        disabled={reel.previousStop === undefined}
        onclick={() => watch('previous')}
      >
        <Icon
          name="back"
          size={17}
        />
      </button>
      <button
        class="play"
        disabled={desk.busy || !reel.ready || reel.stops.length < 2}
        onclick={() => watch('play')}
        title="Play the recorded highlights (Space)"
      >
        <Icon
          name={highlights ? 'pause' : 'play'}
          size={14}
        />
        {highlights ? 'Pause' : reel.ready && reel.nextStop === undefined ? 'Replay' : 'Play'}
        {#if highlights && reel.call}
          {#key reel.event + '-' + reel.speed}
            <span
              class="meter"
              style:--delay={reel.delay + 'ms'}
            ></span>
          {/key}
        {/if}
      </button>
      <button
        class="square"
        title="Next highlight (→)"
        aria-label="Next highlight"
        disabled={reel.nextStop === undefined}
        onclick={() => watch('next')}
      >
        <Icon
          name="next"
          size={17}
        />
      </button>
      <span class="step-count">
        {#if reel.stop}
          {reel.number + 1} / {reel.stops.length}
        {:else}
          #{count(reel.event + 1)}
        {/if}
      </span>
      {#if reel.playing}
        <label class="speed">
          <select
            aria-label="Playback speed"
            bind:value={reel.speed}
          >
            {#each speeds as speed (speed)}<option value={speed}>{speed}×</option>{/each}
          </select>
          <Icon
            name="down"
            size={14}
          />
        </label>
      {/if}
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

    {#if highlights && reel.call}
      {#key reel.event + '-' + reel.speed}
        <div
          class="progress"
          style:--delay={reel.delay + 'ms'}
        ></div>
      {/key}
    {/if}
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
  .controls .square {
    color: var(--muted);
  }
  .controls .help-btn {
    color: var(--soft);
  }
  .play {
    position: relative;
    overflow: hidden;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-width: 96px;
    height: 32px;
    padding: 0 12px;
    border-radius: 7px;
    background: var(--raised);
    border: 1px solid #414a56;
    color: var(--ink);
    font-weight: 620;
    line-height: 1;
    font-size: 13px;
  }
  .play:hover:enabled {
    background: #323b47;
  }
  .play :global(svg) {
    color: var(--gold);
  }
  .meter {
    position: absolute;
    inset: 0;
    background: #ffd18322;
    transform-origin: left center;
    animation: pass var(--delay) linear forwards;
    pointer-events: none;
  }
  .step-count {
    font: 500 12.5px var(--mono);
    color: var(--muted);
    padding: 0 4px;
    white-space: nowrap;
  }
  .speed {
    position: relative;
    display: inline-flex;
    align-items: center;
  }
  .speed select {
    font-size: 12px;
    font-weight: 600;
    appearance: none;
    color: var(--ink);
    border-radius: 5px;
    background: transparent;
    padding: 4px 16px 4px 6px;
  }
  .speed select:hover {
    background: var(--raised);
  }
  .speed option {
    background: var(--panel);
  }
  .speed :global(svg) {
    position: absolute;
    right: 2px;
    color: var(--muted);
    pointer-events: none;
  }
  .progress {
    position: absolute;
    inset: auto 0 0;
    height: 2px;
    background: var(--gold);
    transform-origin: left center;
    animation: pass var(--delay) linear forwards;
  }
  @keyframes pass {
    from {
      transform: scaleX(0);
    }
    to {
      transform: scaleX(1);
    }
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
    .play {
      min-width: 82px;
      padding: 0 10px;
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
      width: 100%;
      justify-content: space-between;
    }
  }
</style>
