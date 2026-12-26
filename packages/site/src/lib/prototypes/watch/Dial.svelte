<!-- Each arc covers one logged function call. Its angle follows the event log, not elapsed time. -->
<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import { untrack } from 'svelte';
  import { count } from '#lib/figures/Format.ts';
  import { phasesOf } from '#lib/run/Phases.ts';
  import type { Run } from '#lib/run/Run.ts';

  const {
    atlas,
    run,
    focus,
    open,
    playing,
  }: {
    readonly atlas: Atlas.Atlas;
    readonly run: Run;
    readonly playing: boolean;
    readonly focus: number | undefined;
    readonly open: (id: number) => void;
  } = $props();

  const colors = ['#f2cd72', '#ff926e', '#b097ff', '#71e6c6'];
  const labels = ['Read', 'Check types', 'Plan', 'Run'];
  const phases = $derived(phasesOf(atlas, run));
  const trace = $derived(run.trace);
  const frames = $derived(trace.frames);

  const deepest = $derived(
    frames.depth.subarray(0, frames.count).reduce((a, b) => Math.max(a, b), 0)
  );

  const tau = 2 * Math.PI;
  const inner = 0.365;
  const step = $derived((0.89 - inner) / (deepest + 1));
  const angle = (event: number) => (event / trace.eventCount) * tau - Math.PI / 2;
  const radius = (depth: number) => inner + (depth + 0.5) * step;
  let size = $state(0);
  let hovered = $state<number>();
  const chosen = $derived(hovered === undefined ? undefined : frames.functionIndex[hovered]);

  const selected = $derived(
    focus !== undefined ? focus : hovered === undefined ? undefined : frames.start[hovered]
  );

  const draw = (canvas: HTMLCanvasElement) => {
    $effect(() => {
      const ctx = canvas.getContext('2d');

      if (!ctx || size < 1) return;
      const diameter = Math.round(size * Math.max(2, Math.min(3, devicePixelRatio)));
      canvas.width = canvas.height = diameter;
      const half = diameter / 2;
      ctx.setTransform(half, 0, 0, half, half, half);

      const arc = (
        where: number,
        from: number,
        to: number,
        width: number,
        color: string,
        opacity = 1
      ) => {
        if (to <= from) return;
        ctx.beginPath();
        ctx.arc(0, 0, where, from, to);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.globalAlpha = opacity;
        ctx.stroke();
      };

      for (let tick = 0; tick < 180; tick += 1) {
        const a = (tick / 180) * tau;
        const major = tick % 5 === 0;
        ctx.beginPath();
        ctx.moveTo(0.909 * Math.cos(a), 0.909 * Math.sin(a));
        const end = major ? 0.927 : 0.918;
        ctx.lineTo(end * Math.cos(a), end * Math.sin(a));
        ctx.lineWidth = major ? 0.003 : 0.002;
        ctx.strokeStyle = major ? '#637374' : '#364343';
        ctx.stroke();
      }

      for (let i = 0; i < deepest; i += 4) arc(radius(i), 0, tau, 0.0017, '#96b6ad', 0.1);
      const unit = tau / trace.eventCount;

      for (let i = 0; i < frames.count; i += 1) {
        const from = frames.start[i] ?? 0,
          to = (frames.end[i] ?? from) + 1;

        const depth = frames.depth[i] ?? 0;
        const r = radius(depth);
        const segment = phases.findIndex((phase) => from < phase.to);
        const color = colors[segment] ?? '#a9b9bd';
        const length = (to - from) * unit;
        const gap = Math.min(0.003 / r, length * 0.18);
        const alpha = 0.56 + (0.43 * ((depth * 17 + i * 3) % 11)) / 10;
        arc(
          r,
          angle(from) + gap * 0.5,
          angle(from) + Math.max(length - gap * 0.5, 0.0018 / r),
          step * 0.78,
          color,
          alpha
        );
      }

      for (const [i, phase] of phases.entries()) {
        const a = angle(phase.from),
          b = angle(phase.to);

        const color = colors[i] ?? '#fff';
        arc(inner - 0.014, a + 0.008, b - 0.008, 0.01, color);
        arc(0.9, a + 0.003, b - 0.003, 0.0035, color, 0.8);
        const mid = (a + b) * 0.5;
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.rotate(mid);
        ctx.translate(0.967, 0);
        ctx.rotate(Math.sin(mid) > 0 ? -Math.PI / 2 : Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        const k = 0.001;
        ctx.scale(k, k);
        ctx.font = '600 42px Arial, sans-serif';
        ctx.fillText((labels[i] ?? '').toUpperCase(), 0, 0);
        ctx.restore();
      }
    });
  };

  const locate = (event: PointerEvent | MouseEvent) => {
    if (!(event.currentTarget instanceof HTMLElement)) return undefined;
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = ((event.clientY - box.top) / box.height) * 2 - 1;
    const distance = Math.hypot(x, y);

    if (distance < inner || distance > 1) return undefined;

    const at = Math.floor(
      (((Math.atan2(y, x) + Math.PI / 2 + tau) % tau) / tau) * trace.eventCount
    );

    let frame = trace.frameOf[at] ?? 0;
    const depth = Math.floor((distance - inner) / step);

    while (frame >= 0 && (frames.depth[frame] ?? 0) > depth) frame = frames.parent[frame] ?? -1;

    if (frame < 0 || (frames.depth[frame] ?? 0) !== depth) return undefined;

    return frame;
  };

  const point = (event: number) => {
    const a = angle(event);
    const r = radius(frames.depth[trace.frameOf[event] ?? 0] ?? 0);

    return { x: Math.cos(a) * r * 50, y: Math.sin(a) * r * 50 };
  };

  const camera = (el: HTMLElement) => {
    let was = '';
    let lastRun: Run | undefined;
    let active: Animation | undefined;
    $effect(() => {
      const position = focus === undefined ? undefined : point(focus);

      const target =
        position === undefined
          ? 'translate(0%,0%) scale(1)'
          : `translate(${-position.x * 3.1}%,${-position.y * 3.1}%) scale(3.1)`;

      const overview = { transform: 'translate(0%,0%) scale(1)', opacity: 1 };
      const close = { transform: target, opacity: 0.115 };
      const end = position === undefined ? overview : close;
      const start = { transform: was, opacity: was === overview.transform ? 1 : 0.115 };

      active?.cancel();

      if (was && run === lastRun && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const pan = position !== undefined && was !== overview.transform;

        const motion = pan
          ? [start, { ...overview, offset: 0.34 }, { ...overview, offset: 0.55 }, close]
          : [start, end];

        active = el.animate(motion, {
          duration: position === undefined ? 900 : untrack(() => playing) ? 2150 : 1190,
          easing: 'cubic-bezier(.35,.03,.35,1)',
        });
      }

      lastRun = run;
      was = target;
      el.style.transform = target;
      el.style.opacity = String(end.opacity);
    });
  };
</script>

<div
  class={['field', focus !== undefined && 'inside']}
  bind:clientWidth={size}
>
  <div
    class="dial"
    {@attach camera}
  >
    <button
      class="face"
      style:cursor={chosen === undefined ? 'default' : 'pointer'}
      aria-label="Inspect a call in the query recording"
      tabindex={focus === undefined ? 0 : -1}
      onpointermove={(e) => (hovered = locate(e))}
      onpointerleave={() => (hovered = undefined)}
      onclick={(e) => {
        const hit = e.detail === 0 ? 0 : locate(e);
        if (hit === undefined) return;
        const id = frames.functionIndex[hit];
        if (id !== undefined) open(id);
      }}
    >
      <canvas {@attach draw}></canvas>
    </button>
    {#if selected !== undefined}
      {const p = $derived(point(selected))}
      <div
        class="pointer"
        style:left={50 + p.x + '%'}
        style:top={50 + p.y + '%'}
      ></div>
    {/if}
    <div class="center">
      {#if chosen !== undefined && focus === undefined}
        <span class="fn">{Atlas.nameOf(atlas, chosen)}</span>
        <span>View source ↗</span>
      {:else}
        <strong>{count(frames.count)}</strong>
        <span>recorded calls</span>
      {/if}
    </div>
  </div>
</div>

<style>
  .field {
    position: relative;
    width: 100%;
    aspect-ratio: 1;
    isolation: isolate;
    container-type: inline-size;
  }
  .dial,
  .face,
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .dial {
    transform-origin: 50% 50%;
  }
  .face {
    border-radius: 50%;
    touch-action: pan-y;
  }
  .inside {
    pointer-events: none;
  }
  .center {
    pointer-events: none;
    position: absolute;
    inset: 34%;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    text-align: center;
    line-height: 1.04;
    font-size: max(11px, 2.4cqi);
    color: #acb9ba;
    gap: 1.35cqi;
  }
  .center strong {
    color: #f5fff8;
    font-size: 7.6cqi;
    letter-spacing: -0.055em;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  .fn {
    font: 500 2.45cqi/1.26 var(--font-mono);
    overflow-wrap: anywhere;
    max-width: 100%;
    color: #fff;
  }
  .pointer {
    position: absolute;
    pointer-events: none;
    width: 2.1%;
    aspect-ratio: 1;
    border: 1px solid #fff;
    background: white;
    box-shadow:
      0 0 6px 2px #fff6,
      0 0 0 4px #141514aa;
    border-radius: 50%;
    transform: translate(-50%, -50%);
  }
  @media (prefers-reduced-motion: no-preference) {
    canvas {
      animation: appear 1.15s cubic-bezier(0.15, 0.55, 0.13, 1) both;
    }
  }
  @keyframes appear {
    from {
      transform: rotate(-25deg) scale(0.86);
      opacity: 0.04;
    }
    to {
      transform: none;
      opacity: 1;
    }
  }
</style>
