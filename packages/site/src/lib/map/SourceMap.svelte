<!-- @component Every line of the backend's source, lit where a query went; two queries print over each other. -->
<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import { untrack } from 'svelte';
  import type { MapData } from '#lib/data/AtlasFiles.ts';
  import type { Run } from '#lib/run/Run.ts';
  import * as CanvasRenderer from './CanvasRenderer.ts';
  import * as LineCounts from './LineCounts.ts';
  import * as MapLayout from './MapLayout.ts';
  import * as MapRenderer from './MapRenderer.ts';
  import * as Sparks from './Sparks.ts';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly data: MapData;
    readonly runs: ReadonlyArray<Run>;
    /** How far along the run the map shows, from 0 to 1. */
    readonly clock: number;
    readonly isPlaying?: boolean;
    readonly onOpen?: (functionIndex: number, line: number) => void;
  }

  const { atlas, data, runs, clock, isPlaying = false, onOpen }: Props = $props();

  let width = $state(0);
  let height = $state(0);
  let pointer = $state.raw<MapLayout.Place>();

  const narrow = 640;
  const labelHeight = 22;

  const layout = $derived(
    width === 0 || height === 0
      ? undefined
      : MapLayout.make(atlas.index, {
          width,
          height: height - labelHeight,
          rows: width < narrow ? 4 : 1,
          columnWidth: width < narrow ? 3.5 : 4.5,
          areaGap: width < narrow ? 6 : 10,
          rowGap: labelHeight,
          fileGapLines: 8,
        })
  );

  const lit = $derived(
    layout === undefined
      ? []
      : runs.map((run) => ({
          lit: LineCounts.litLines(atlas, data.lineCounts, layout.lineOffsets, run.trace),
          events: run.trace.eventCount,
        }))
  );

  const parseColor = (name: string): MapRenderer.Color => {
    const pen = document.createElement('canvas').getContext('2d');

    if (pen === null) return [0, 0, 0];

    // WARNING: the built stylesheet shortens colors such as #ffffff to #fff; a canvas spells them out.
    pen.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const hex = String(pen.fillStyle);
    const channel = (at: number): number => Number.parseInt(hex.slice(at, at + 2), 16) / 255;

    return [channel(1), channel(3), channel(5)];
  };

  const paint = (canvas: HTMLCanvasElement) => {
    const colors: MapRenderer.MapColors = {
      paper: parseColor('--color-paper'),
      quiet: parseColor('--color-quiet'),
      a: parseColor('--color-blue'),
      b: parseColor('--color-orange'),
      both: parseColor('--color-ink'),
    };

    const renderer =
      MapRenderer.make(canvas, data.shapes, colors) ??
      CanvasRenderer.make(canvas, data.shapes, colors);

    $effect(() => {
      if (layout === undefined || renderer === undefined) return;

      const scale = devicePixelRatio;

      canvas.width = Math.round(layout.width * scale);
      canvas.height = Math.round(layout.height * scale);
      renderer.setLayout(layout);
      renderer.setRuns(lit);
      renderer.draw(
        { x: 0, y: 0, scale },
        untrack(() => [clock, clock])
      );
    });

    $effect(() => {
      if (layout !== undefined) {
        renderer?.draw({ x: 0, y: 0, scale: devicePixelRatio }, [clock, clock]);
      }
    });

    return () => renderer?.dispose();
  };

  const spark = (canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d');

    $effect(() => {
      const run = runs[0];

      if (layout === undefined || context === null || run === undefined || !isPlaying) return;

      const scale = devicePixelRatio;

      canvas.width = Math.round(layout.width * scale);
      canvas.height = Math.round(layout.height * scale);
      const color = getComputedStyle(canvas).color;
      const sparks = Sparks.make(context, atlas, layout, run, color, scale);
      let request = 0;

      sparks.restart(untrack(() => clock) * run.trace.eventCount);

      const step = (now: number): void => {
        sparks.draw(untrack(() => clock) * run.trace.eventCount, now);
        request = requestAnimationFrame(step);
      };

      request = requestAnimationFrame(step);

      return () => {
        cancelAnimationFrame(request);
        context.clearRect(0, 0, canvas.width, canvas.height);
      };
    });
  };

  const functionAt = (
    place: MapLayout.Place
  ): { readonly functionIndex: number; readonly line: number } | undefined => {
    const found = layout === undefined ? undefined : MapLayout.lineAt(layout, place);

    if (found === undefined) return undefined;

    const functionIndex = atlas.index.names.findIndex(
      (_, index) =>
        atlas.index.fileOf[index] === found.file &&
        (atlas.index.lines[index] ?? 0) <= found.line &&
        (atlas.index.ends[index] ?? 0) >= found.line
    );

    return functionIndex === -1 ? undefined : { functionIndex, line: found.line };
  };

  const pointed = $derived(pointer === undefined ? undefined : functionAt(pointer));

  const pointedCalls = $derived(
    pointed === undefined
      ? 0
      : (runs[0]?.trace.counts[atlas.baseOfFunction[pointed.functionIndex] ?? 0] ?? 0)
  );

  const placeOfEvent = (event: PointerEvent | MouseEvent): MapLayout.Place => ({
    x: event.offsetX,
    y: event.offsetY,
  });

  const numbers = new Intl.NumberFormat('en-US');
</script>

<div
  class="map"
  bind:clientWidth={width}
  bind:clientHeight={height}
>
  {#if layout !== undefined}
    {#each layout.areas as area (area.name)}
      <span
        class={['area', area.name.length * 7.2 > area.width + 4 && 'is-tight']}
        style:left="{area.x}px"
        style:top="{area.y}px"
        style:width="{area.width}px"
      >
        {area.name}
      </span>
    {/each}
  {/if}
  <div
    class="sheet"
    style:top="{labelHeight}px"
  >
    <canvas
      {@attach paint}
      class="absolute inset-0 h-full w-full"
    ></canvas>
    <canvas
      {@attach spark}
      class="text-blue absolute inset-0 h-full w-full"
    ></canvas>
    <button
      type="button"
      class={['absolute inset-0', pointed === undefined && 'cursor-default']}
      aria-label="Open the function under the pointer"
      tabindex="-1"
      onpointermove={(event) => {
        pointer = event.pointerType === 'mouse' ? placeOfEvent(event) : undefined;
      }}
      onpointerleave={() => {
        pointer = undefined;
      }}
      onclick={(event) => {
        const found = functionAt(placeOfEvent(event));

        if (found !== undefined) onOpen?.(found.functionIndex, found.line);
      }}
    ></button>
    {#if pointed !== undefined && pointer !== undefined}
      <div
        class="tip"
        style:left="{Math.min(pointer.x, width - 280)}px"
        style:top="{pointer.y + 18}px"
      >
        <span class="font-mono text-[0.8125rem] font-bold">
          {atlas.index.names[pointed.functionIndex]}()
        </span>
        <span class="text-[0.8125rem]">
          {pointedCalls === 0
            ? 'Not called'
            : `Called ${numbers.format(pointedCalls)} ${pointedCalls === 1 ? 'time' : 'times'}`}
        </span>
      </div>
    {/if}
  </div>
</div>

<style>
  .map {
    position: absolute;
    inset: 0;
  }

  .sheet {
    position: absolute;
    inset: 0;
  }

  .area {
    position: absolute;
    z-index: 1;
    pointer-events: none;
    overflow: hidden;
    color: var(--color-muted);
    font-size: 0.8125rem;
    line-height: 1.25rem;
    text-shadow:
      0 0 2px var(--color-paper),
      0 0 3px var(--color-paper),
      0 0 4px var(--color-paper);
    white-space: nowrap;
  }

  .is-tight {
    visibility: hidden;
  }

  .tip {
    position: absolute;
    z-index: 10;
    display: grid;
    padding: 0.5rem 0.75rem 0.375rem;
    border-radius: var(--radius-control);
    background: var(--color-ink);
    color: var(--color-paper);
    pointer-events: none;
    white-space: nowrap;
  }
</style>
