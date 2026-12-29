<script lang="ts">
  import type * as Atlas from '@whatthepg/trace/Atlas';
  import { onMount, untrack } from 'svelte';
  import { count } from '#lib/site/Format.ts';
  import Icon from '#lib/site/Icon.svelte';
  import type { Result } from './Execution.ts';
  import type { PresetKey, Side } from './Experiments.ts';
  import Notes from './Notes.svelte';
  import Source from './Source.svelte';
  import Stops from './Stops.svelte';
  import Timeline from './Timeline.svelte';
  import { TracePlayer } from './TracePlayer.svelte.ts';
  import { letter, sides, type Tracer } from './Tracer.svelte.ts';

  const {
    tracer,
    atlas,
    result,
    name,
    explain,
  }: {
    readonly tracer: Tracer;
    readonly atlas: Atlas.Atlas;
    readonly result: Result;
    readonly name: PresetKey;
    readonly explain: () => void;
  } = $props();

  const player = untrack(() => new TracePlayer(tracer.lab, atlas, result, name));

  const workspace = untrack(() => tracer.workspace);
  let region = $state.raw<HTMLElement>();

  onMount(() => player.load(workspace.highlight));

  $effect(() => {
    if (player.ready && player.manual) {
      workspace.highlight = player.stop?.label ?? '';
    }
  });

  $effect(() => {
    const target = tracer.target;

    if (!player.ready || !target || target.result !== player.result) return;
    player.seek(target.event);
    tracer.target = undefined;

    const element = region;

    if (!element || innerWidth > 860) return;

    element.scrollIntoView({
      block: 'start',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  });

  const switchSide = (side: Side) => {
    if (tracer.busy || workspace.side === side) return;

    if (player.stop) workspace.highlight = player.stop.label;
    tracer.select(side);
  };

  const shortcut = (e: KeyboardEvent) => {
    if (
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      !player.ready ||
      document.querySelector('dialog[open]')
    )
      return;

    if (e.key === 'Escape' && player.expanded) {
      player.expand(false);

      return;
    }

    const target = e.target;

    if (
      target instanceof HTMLElement &&
      target.closest('input,textarea,select,summary,[contenteditable]')
    )
      return;

    const step = e.shiftKey || player.expanded;

    if (e.key === 'ArrowRight') player.seek(step ? player.nextLine : player.nextStop);
    else if (e.key === 'ArrowLeft') player.seek(step ? player.previousLine : player.previousStop);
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
    inert={player.expanded}
  >
    {#if !workspace.sandbox}
      <div
        class="trace-switch"
        role="group"
        aria-label="Choose query trace"
      >
        <span class="trace-label">Tracing</span>
        {#each sides as side (side)}
          <button
            class={['side-btn', workspace.side === side && 'active', side === 1 && 'b']}
            disabled={tracer.busy || !workspace.results[side]}
            aria-pressed={workspace.side === side}
            onclick={() => switchSide(side)}
          >
            <span class={['letter', side === 1 && 'b']}>{letter(side)}</span>
            <span>{workspace.label(side, workspace.results[side]?.sql)}</span>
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
        disabled={player.previousStop === undefined}
        onclick={() => player.seek(player.previousStop)}
      >
        <Icon
          name="left"
          size={15}
        /><span>Prev</span>
      </button>
      <span class="step-count">
        {#if player.stop}
          {player.number + 1} / {player.stops.length}
        {:else}
          #{count(player.event + 1)}
        {/if}
      </span>
      <button
        class="quiet step-btn"
        title="Next highlight (→)"
        aria-label="Next highlight"
        disabled={player.nextStop === undefined}
        onclick={() => player.seek(player.nextStop)}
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
    inert={player.expanded}
  >
    <Timeline {player} />
  </div>

  <div class="inspection">
    <Stops {player} />
    <div class="stage">
      <Notes
        {player}
        {tracer}
      />
      <Source {player} />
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
