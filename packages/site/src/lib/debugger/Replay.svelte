<script lang="ts">
  import type * as Atlas from '@whatthepg/trace/Atlas';
  import { onMount, untrack } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import type { Desk } from './Desk.svelte.ts';
  import type { Result } from './Execution.ts';
  import type { Name } from './Experiments.ts';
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
    class="transport"
    inert={reel.expanded}
  >
    <div class="controls">
      <div class="row">
        <button
          class="square"
          title="Previous highlight (←)"
          aria-label="Previous highlight"
          disabled={reel.previousStop === undefined}
          onclick={() => watch('previous')}
        >
          <Icon
            name="back"
            size={18}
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
            size={15}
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
            size={18}
          />
        </button>
      </div>
      <div class="speed-row">
        <span>
          {#if reel.stop}
            <span class="prefix">Highlight{' '}</span>{reel.number + 1} / {reel.stops.length}
          {:else}
            <span class="prefix">Recording</span>
          {/if}
        </span>
        <label>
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
    <Timeline
      {reel}
      {explain}
    />
  </div>
  <div class="inspection">
    <Stops {reel} />
    <Source {reel} />
    <Notes
      {reel}
      {desk}
      {explain}
    />
  </div>
</div>

<style>
  .recording {
    display: flex;
    flex-direction: column;
    min-height: 0;
    flex: 1;
  }
  .transport {
    display: grid;
    grid-template-columns: var(--side) minmax(0, 1fr);
    height: clamp(94px, 12vh, 144px);
    background: #12171c;
    border-bottom: 1px solid var(--rule);
    flex: none;
  }
  .controls {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 5px;
    position: relative;
    border-right: 1px solid var(--rule);
    padding: 8px 7px 3px;
  }
  .row,
  .speed-row,
  .play,
  label {
    display: flex;
    align-items: center;
  }
  .row {
    justify-content: center;
    gap: 6px;
    width: 100%;
  }
  .row .square {
    color: var(--muted);
  }
  .meter {
    position: absolute;
    inset: 0;
    background: #ffd18322;
    transform-origin: left center;
    animation: pass var(--delay) linear forwards;
    pointer-events: none;
  }
  .play {
    position: relative;
    overflow: hidden;
    justify-content: center;
    gap: 8px;
    min-width: 143px;
    min-height: 36px;
    border-radius: 7px;
    background: var(--raised);
    border: 1px solid #414a56;
    color: var(--ink);
    font-weight: 630;
    line-height: 1;
    font-size: 14px;
    padding-top: 1px;
  }
  .play:hover {
    background: #323b47;
  }
  .play :global(svg) {
    color: var(--gold);
    margin-top: -1px;
  }
  .speed-row {
    justify-content: center;
    gap: 15px;
    color: var(--muted);
    font-size: 12.5px;
  }
  label {
    position: relative;
  }
  select {
    font-size: 12px;
    font-weight: 600;
    appearance: none;
    color: var(--ink);
    border-radius: 4px;
    background: transparent;
    padding: 4px 14px 4px 5px;
  }
  select:hover {
    background: var(--raised);
  }
  option {
    background: var(--panel);
  }
  label :global(svg) {
    position: absolute;
    right: 0;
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
  .inspection {
    display: grid;
    grid-template-columns: var(--side) minmax(0, 1fr) var(--right);
    grid-template-rows: minmax(0, 1fr);
    min-height: 0;
    flex: 1;
  }
  @media (max-width: 1060px) and (min-width: 861px) {
    .play {
      min-width: 124px;
      font-size: 13px;
    }
    .row {
      gap: 2px;
    }
  }
  @media (min-width: 861px) and (max-height: 829px) {
    .transport {
      height: 86px;
    }
  }
  @media (max-width: 860px) {
    .inspection {
      display: flex;
      flex-direction: column;
    }
    .transport {
      position: sticky;
      top: var(--replay-offset, -90px);
      z-index: 3;
      height: auto;
      display: flex;
      flex-direction: column-reverse;
    }
    .controls {
      flex-direction: row;
      justify-content: space-between;
      border-top: 1px solid var(--hair);
      border-right: none;
      padding: 5px 13px 6px 6px;
      gap: 5px;
    }
    .row {
      width: auto;
      gap: 1px;
    }
    .play {
      min-width: 126px;
      font-size: 13px;
    }
    .speed-row {
      gap: 7px;
      font-size: 12px;
    }
    select {
      min-height: 32px;
    }
    .progress {
      inset: auto 0 -1px;
    }
  }
  @media (max-width: 397px) {
    .speed-row {
      gap: 4px;
    }
    .speed-row > span {
      min-width: 32px;
      text-align: right;
    }
    .row .square {
      width: 32px;
    }
    .controls {
      padding-inline: 6px 9px;
    }
    .speed-row .prefix {
      display: none;
    }
  }
</style>
