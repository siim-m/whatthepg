<!-- One column per interval of the ordered log. Nesting points up from the base. -->
<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import { count } from '#lib/figures/Format.ts';
  import { phasesOf } from '#lib/run/Phases.ts';
  import type { Run } from '#lib/run/Run.ts';

  const {
    atlas,
    run,
    event,
    seek,
  }: {
    readonly atlas: Atlas.Atlas;
    readonly run: Run;
    readonly event: number;
    readonly seek: (event: number) => void;
  } = $props();

  const trace = $derived(run.trace);
  const phases = $derived(phasesOf(atlas, run));
  const palette = ['#db773d', '#497aca', '#8154c8', '#198977'];

  const names = new Map([
    ['Parse', 'Read'],
    ['Analyze', 'Check'],
    ['Plan', 'Plan'],
    ['Execute', 'Run'],
  ]);

  let width = $state(0);
  let height = $state(0);
  let hover = $state<number>();

  const draw = (canvas: HTMLCanvasElement) => {
    $effect(() => {
      const ctx = canvas.getContext('2d');

      if (!ctx || width === 0 || height === 0) return;
      const scale = Math.min(3, devicePixelRatio);
      canvas.width = width * scale;
      canvas.height = height * scale;
      ctx.scale(scale, scale);
      const { frames, eventCount } = trace;
      const depth = frames.depth.subarray(0, frames.count).reduce((a, b) => Math.max(a, b), 0);
      const dy = Math.max(0.35, (height - 3) / (depth + 1));
      const dx = width / eventCount;

      for (let i = 0; i < frames.count; i += 1) {
        const from = frames.start[i] ?? 0;
        const to = (frames.end[i] ?? from) + 1;
        const level = frames.depth[i] ?? 0;
        ctx.fillStyle = palette[phases.findIndex((p) => from < p.to)] ?? '#7352cb';
        ctx.globalAlpha = 0.55 + (0.45 * ((i * 3 + level * 11) % 7)) / 6;
        ctx.fillRect(
          from * dx,
          height - (level + 1) * dy,
          Math.max(0.7, (to - from) * dx - 0.45),
          Math.max(0.5, dy - 0.45)
        );
      }
    });
  };

  const last = $derived(trace.eventCount - 1);

  const point = (e: PointerEvent) =>
    Math.max(0, Math.min(last, Math.round((e.offsetX / width) * last)));

  const progress = (at: number) => (100 * at) / Math.max(1, last) + '%';
</script>

<div class="timeline">
  <div
    class="chart"
    bind:clientWidth={width}
    bind:clientHeight={height}
  >
    <canvas {@attach draw}></canvas>
    <div
      class="pin"
      style:left={progress(event)}
    ></div>
    {#if hover !== undefined}
      <div
        class="tooltip"
        style:left={'clamp(110px,' + progress(hover) + ',100% - 110px)'}
      >
        {Atlas.nameOf(atlas, trace.frames.functionIndex[trace.frameOf[hover] ?? 0] ?? 0)} ·
        {count(hover + 1)}
      </div>
    {/if}
    <input
      type="range"
      min="0"
      max={last}
      value={event}
      aria-label="Seek through recorded steps"
      aria-valuetext={'Step ' + count(event + 1) + ' of ' + count(trace.eventCount)}
      oninput={(e) => seek(Number(e.currentTarget.value))}
      onpointermove={(e) => {
        hover = point(e);
      }}
      onpointerleave={() => (hover = undefined)}
      onpointerup={() => (hover = undefined)}
    />
  </div>
  <div class="phases">
    {#each phases as phase, i (phase.from)}
      <button
        style:--paint={palette[i]}
        style:width={(100 * (phase.to - phase.from)) / trace.eventCount + '%'}
        aria-label={'Jump to ' + phase.name}
        onclick={() => seek(phase.from)}
      >
        <span>{names.get(phase.name) ?? phase.name}</span>
      </button>
    {/each}
  </div>
</div>

<style>
  .timeline {
    position: relative;
    min-width: 0;
    isolation: isolate;
  }
  .chart {
    position: relative;
    height: clamp(52px, 8.5vh, 115px);
    background-size: 5% 100%;
    background-image: linear-gradient(to right, #89899c16 1px, transparent 1px);
  }
  canvas,
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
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
    border: 0;
  }
  .chart:focus-within {
    outline: 2px solid #876cdf;
    outline-offset: 3px;
  }
  .pin {
    position: absolute;
    top: -3px;
    bottom: -4px;
    width: 2px;
    background: #1f2332;
    box-shadow: 0 0 0 1px #fffd;
  }
  .pin::after {
    content: '';
    position: absolute;
    top: -1px;
    left: -4px;
    width: 10px;
    height: 11px;
    background: #1f2332;
    clip-path: polygon(0 0, 100% 0, 100% 56%, 50% 100%, 0 56%);
  }
  .phases {
    display: flex;
    height: 25px;
  }
  .phases button {
    border-top: 2px solid var(--paint);
    color: var(--paint);
    font-weight: 600;
    overflow: hidden;
    text-align: left;
    padding-top: 5px;
    font-size: 12px;
    line-height: 1;
  }
  .phases span {
    display: inline-block;
    white-space: nowrap;
    max-width: 100%;
    overflow: hidden;
    vertical-align: middle;
  }
  .phases button:hover {
    background: #f6f7fa;
  }
  .tooltip {
    position: absolute;
    bottom: calc(100% + 4px);
    transform: translateX(-50%);
    white-space: nowrap;
    font: 11px var(--font-mono);
    background: #222333;
    color: white;
    padding: 6px 9px;
    border-radius: 4px;
    max-width: 225px;
    text-overflow: ellipsis;
    overflow: hidden;
    z-index: 2;
    pointer-events: none;
  }
  @media (width < 800px) {
    .phases {
      display: none;
    }
    .chart {
      height: 60px;
    }
  }
</style>
