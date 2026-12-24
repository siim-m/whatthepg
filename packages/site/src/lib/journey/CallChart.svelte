<!-- @component The calls around one moment of a run: time goes right, deeper calls go down. -->
<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import type { Run } from '#lib/run/Run.ts';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly run: Run;
    readonly event: number;
    readonly onMove: (event: number) => void;
  }

  const { atlas, run, event, onMove }: Props = $props();

  let width = $state(0);

  const rows = 9;
  const rowHeight = 24;
  const callersShown = 6;
  const pixelsPerEvent = 5;
  const minLabelWidth = 34;
  const characterWidth = 7;
  const height = rows * rowHeight;

  const span = $derived(width / pixelsPerEvent);
  const from = $derived(event - span / 2);

  interface Bar {
    readonly frame: number;
    readonly left: number;
    readonly right: number;
    readonly row: number;
  }

  const inStack = $derived.by(() => {
    const frames = new Set<number>();

    for (
      let at = run.trace.frameOf[event] ?? 0;
      at !== -1;
      at = run.trace.frames.parent[at] ?? -1
    ) {
      frames.add(at);
    }

    return frames;
  });

  const bars = $derived.by((): ReadonlyArray<Bar> => {
    const { frames, eventCount, frameOf } = run.trace;
    const to = Math.min(eventCount - 1, Math.ceil(from + span));
    const first = Math.max(0, Math.floor(from));
    const depth = frames.depth[frameOf[event] ?? 0] ?? 0;
    const top = Math.max(0, depth - callersShown);
    const visible: Array<number> = [];

    for (let at = frameOf[first] ?? 0; at !== -1; at = frames.parent[at] ?? -1) visible.push(at);

    let next = frameOf[first] ?? 0;

    while (next < frames.count && (frames.start[next] ?? 0) <= first) next += 1;

    for (; next < frames.count && (frames.start[next] ?? 0) <= to; next += 1) visible.push(next);

    return visible.flatMap((frame) => {
      const row = (frames.depth[frame] ?? 0) - top;

      return row < 0 || row >= rows
        ? []
        : [{ frame, row, left: frames.start[frame] ?? 0, right: (frames.end[frame] ?? 0) + 1 }];
    });
  });

  const nameOf = (frame: number): string =>
    Atlas.nameOf(atlas, run.trace.frames.functionIndex[frame] ?? 0);

  const draw = (canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d');

    $effect(() => {
      if (context === null || width === 0) return;

      const scale = devicePixelRatio;
      const style = getComputedStyle(document.documentElement);
      const color = (name: string): string => style.getPropertyValue(`--color-${name}`);

      canvas.width = width * scale;
      canvas.height = height * scale;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);
      context.font = `500 12px ${style.getPropertyValue('--font-mono')}`;
      context.textBaseline = 'middle';

      for (const { frame, left, right, row } of bars) {
        const x = Math.max(-2, (left - from) * pixelsPerEvent);
        const end = Math.min(width + 2, (right - from) * pixelsPerEvent);
        const isCurrent = inStack.has(frame);

        context.fillStyle = color(isCurrent ? 'blue' : 'blue-wash');
        context.fillRect(x, row * rowHeight, Math.max(1, end - x - 1), rowHeight - 1);

        if (end - x < minLabelWidth) continue;

        const label = nameOf(frame);
        const room = Math.floor((end - x - 12) / characterWidth);

        context.fillStyle = color(isCurrent ? 'paper' : 'blue-deep');
        context.fillText(
          label.length > room ? `${label.slice(0, Math.max(1, room - 1))}…` : label,
          x + 6,
          row * rowHeight + rowHeight / 2 + 1
        );
      }

      context.fillStyle = color('ink');
      context.fillRect(width / 2 - 1, 0, 2, height);
    });
  };

  let grabbed = $state.raw<{ readonly x: number; readonly event: number }>();
</script>

<div
  class="border-rule mt-2 border-t"
  bind:clientWidth={width}
>
  <canvas
    {@attach draw}
    class="block w-full cursor-grab touch-pan-y active:cursor-grabbing"
    style:height="{height}px"
    aria-hidden="true"
    onpointerdown={(press) => {
      press.currentTarget.setPointerCapture(press.pointerId);
      grabbed = { x: press.offsetX, event };
    }}
    onpointermove={(drag) => {
      if (grabbed === undefined) return;

      const moved = Math.round((grabbed.x - drag.offsetX) / pixelsPerEvent);

      onMove(Math.max(0, Math.min(run.trace.eventCount - 1, grabbed.event + moved)));
    }}
    onpointerup={(release) => {
      const isClick = grabbed !== undefined && Math.abs(grabbed.x - release.offsetX) < 3;

      grabbed = undefined;

      if (isClick) {
        onMove(
          Math.max(
            0,
            Math.min(run.trace.eventCount - 1, Math.round(from + release.offsetX / pixelsPerEvent))
          )
        );
      }
    }}
  ></canvas>
</div>
