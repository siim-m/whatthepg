<script lang="ts">
  import * as Atlas from '@whatthepg/trace/Atlas';
  import Icon from '#lib/controls/Icon.svelte';
  import { count } from '#lib/figures/Format.ts';
  import { phasesOf } from '#lib/run/Phases.ts';
  import type { Reel } from './Reel.svelte.ts';

  const { reel, explain }: { readonly reel: Reel; readonly explain: () => void } = $props();
  const trace = $derived(reel.trace);
  const phases = $derived(phasesOf(reel.atlas, reel.result.run));

  const colors = new Map([
    ['Parse', '#f3ac7f'],
    ['Analyze', '#88c5fa'],
    ['Plan', '#bc9bf4'],
    ['Execute', '#6cd2ae'],
  ]);

  const names = new Map([
    ['Parse', 'Read SQL'],
    ['Analyze', 'Check'],
    ['Plan', 'Plan'],
    ['Execute', 'Run'],
  ]);

  const percent = (at: number) => (100 * at) / Math.max(1, reel.last) + '%';
  const cut = $derived(trace.completeUntil < trace.eventCount);
  let width = $state(0);
  let height = $state(0);
  let hover = $state<number>();
  let dragging = $state(false);

  const draw = (canvas: HTMLCanvasElement) => {
    $effect(() => {
      const ctx = canvas.getContext('2d');

      if (!ctx || !width || !height) return;
      const scale = Math.min(3, devicePixelRatio);
      canvas.width = width * scale;
      canvas.height = height * scale;
      ctx.scale(scale, scale);
      const { frames, eventCount } = trace;
      const depth = frames.depth.subarray(0, frames.count).reduce((a, b) => Math.max(a, b), 0);
      const dy = Math.max(0.35, (height - 6) / (depth + 1));
      const dx = width / eventCount;
      let p = 0;

      for (let frame = 0; frame < frames.count; frame++) {
        const from = frames.start[frame] ?? 0;
        const to = (frames.end[frame] ?? from) + 1;
        const level = frames.depth[frame] ?? 0;

        while (p < phases.length - 1 && from >= (phases[p]?.to ?? eventCount)) p++;
        ctx.fillStyle = colors.get(phases[p]?.name ?? '') ?? '#80ccb2';
        ctx.globalAlpha = 0.6 + (0.4 * ((frame * 3 + level * 11) % 7)) / 6;
        ctx.fillRect(
          from * dx,
          height - (level + 1) * dy,
          Math.max(0.8, (to - from) * dx - 0.5),
          Math.max(0.6, dy - 0.55)
        );
      }
    });
  };

  const fullName = (event: number) =>
    Atlas.nameOf(reel.atlas, trace.frames.functionIndex[trace.frameOf[event] ?? 0] ?? 0);

  const move = (e: PointerEvent) => {
    hover = Math.max(0, Math.min(reel.last, Math.round((e.offsetX / width) * reel.last)));
  };

  const drop = () => {
    hover = undefined;
    dragging = false;
  };
</script>

<div class="graph">
  <div class="key">
    <div class="legend">
      {#each phases as phase (phase.from)}
        <button
          aria-label={'Jump to ' + phase.name}
          title={'Go to ' + phase.name}
          style:--paint={colors.get(phase.name)}
          onclick={() => reel.seek(phase.from)}
        >
          <i></i>{names.get(phase.name) ?? phase.name}
        </button>
      {/each}
    </div>
    <div class="counter">
      <button
        class="info"
        title="What does this graph show?"
        onclick={explain}
      >
        <Icon
          name="info"
          size={14}
        /><span class="long">{cut ? 'Partial recording' : 'Recorded events'}</span>
      </button>
      <button
        class="square"
        title="Previous event"
        aria-label="Previous event"
        disabled={reel.event === 0}
        onclick={() => reel.seek(reel.event - 1)}
      >
        <Icon
          name="left"
          size={16}
        />
      </button>
      <span class="at">{count(reel.event + 1)}<span>/ {count(trace.eventCount)}</span></span>
      <button
        class="square"
        title="Next event"
        aria-label="Next event"
        disabled={reel.event === reel.last}
        onclick={() => reel.seek(reel.event + 1)}
      >
        <Icon
          name="right"
          size={16}
        />
      </button>
    </div>
  </div>
  <div
    class="chart"
    bind:clientWidth={width}
    bind:clientHeight={height}
  >
    <canvas {@attach draw}></canvas>
    <div
      class={['cursor', dragging && 'drag']}
      style:left={percent(reel.event)}
    ></div>
    {#if cut}
      <div
        class="cut"
        style:left={percent(trace.completeUntil)}
      ></div>
    {/if}
    {#if hover !== undefined}
      <div
        class="ruler"
        style:left={percent(hover)}
      ></div>
      <div
        class="tip"
        style:left={'clamp(115px,' + percent(hover) + ',100% - 115px)'}
      >
        <span>{fullName(hover)}</span><b>#{count(hover + 1)}</b>
      </div>
    {/if}
    <input
      type="range"
      min="0"
      max={reel.last}
      value={reel.event}
      aria-label="Seek through recorded events"
      aria-valuetext={
        'Event ' + count(reel.event + 1) + ' of ' + count(trace.eventCount) + ', ' + reel.name
      }
      oninput={(e) => reel.seek(Number(e.currentTarget.value))}
      onpointermove={move}
      onpointerdown={() => (dragging = true)}
      onpointerleave={drop}
      onpointerup={drop}
      onpointercancel={drop}
    />
  </div>
</div>

<style>
  .graph {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 4px 20px 11px;
    gap: 3px;
  }
  .key,
  .counter,
  .legend,
  .legend button,
  .info,
  .tip {
    display: flex;
    align-items: center;
  }
  .key {
    justify-content: space-between;
    gap: 7px;
    min-height: 31px;
  }
  .legend {
    gap: 16px;
  }
  .legend button,
  .info {
    gap: 6px;
    color: var(--muted);
    font-size: 12px;
    line-height: 1;
    height: 28px;
  }
  .legend button:hover {
    color: var(--paint);
  }
  .legend i {
    width: 8px;
    height: 8px;
    border-radius: 2px;
    background: var(--paint);
    margin-bottom: 1px;
  }
  .info {
    color: var(--soft);
    gap: 5px;
    margin-right: 5px;
  }
  .info:hover {
    color: var(--ink);
  }
  .counter .square {
    width: 24px;
    height: 26px;
    min-height: 26px;
  }
  .at {
    font: 500 12px/1 var(--mono);
    letter-spacing: -0.3px;
    color: var(--gold);
    white-space: nowrap;
    min-width: 12ch;
    text-align: center;
  }
  .at span {
    color: var(--muted);
  }
  .chart {
    position: relative;
    flex: 1;
    background-size: 5% 100%;
    background-image: linear-gradient(to right, #ffffff0b 1px, transparent 1px);
    min-height: 32px;
    isolation: isolate;
  }
  canvas,
  input,
  .cut {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .cut {
    background: repeating-linear-gradient(
      45deg,
      #4c4345bb,
      #4c4345bb 4px,
      #262328bb 4px,
      #262328bb 8px
    );
    width: auto;
  }
  input {
    appearance: none;
    opacity: 0;
    cursor: crosshair;
    margin: 0;
    touch-action: pan-y;
  }
  input::-webkit-slider-thumb {
    appearance: none;
    width: 1px;
    height: 100%;
  }
  input::-moz-range-thumb {
    width: 1px;
    height: 100%;
  }
  .chart:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 3px;
  }
  .cursor,
  .ruler {
    position: absolute;
    top: 2px;
    bottom: -3px;
    background: var(--gold);
    box-shadow: 0 0 0 1px #14171c80;
    width: 2px;
    margin-left: -1px;
    pointer-events: none;
  }
  .cursor::before {
    content: '';
    position: absolute;
    left: -4px;
    top: -3px;
    width: 10px;
    height: 11px;
    background: var(--gold);
    clip-path: polygon(0 0, 100% 0, 100% 56%, 50% 100%, 0 56%);
  }
  .cursor:not(.drag) {
    transition: left 0.34s cubic-bezier(0.12, 0.75, 0.22, 1);
  }
  .ruler {
    width: 1px;
    background: white;
    opacity: 0.7;
  }
  .tip {
    position: absolute;
    bottom: calc(100% + 3px);
    pointer-events: none;
    transform: translateX(-50%);
    background: var(--raised);
    border: 1px solid #49515d;
    box-shadow: 0 4px 20px #0005;
    padding: 6px 9px;
    border-radius: 6px;
    font: 12px var(--mono);
    gap: 8px;
    max-width: 235px;
    white-space: nowrap;
  }
  .tip span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tip b {
    font-weight: 500;
    color: var(--gold);
  }
  @media (max-width: 1000px) {
    .long {
      display: none;
    }
    .legend {
      gap: 10px;
    }
  }
  @media (max-width: 860px) {
    .graph {
      padding: 1px 14px 10px;
      gap: 0;
    }
    .legend {
      gap: 9px;
    }
    .legend button {
      font-size: 11.5px;
      gap: 4px;
    }
    .legend i {
      width: 6px;
      height: 6px;
    }
    .info {
      display: none;
    }
    .counter .square {
      width: 20px;
    }
    .at {
      font-size: 11px;
    }
    .chart {
      min-height: 49px;
    }
    .counter {
      margin-right: -6px;
    }
  }
  @media (max-width: 365px) {
    .legend button {
      font-size: 10px;
    }
    .legend {
      gap: 5px;
    }
    .at {
      font-size: 10px;
    }
    .graph {
      padding-inline: 10px;
    }
  }
</style>
