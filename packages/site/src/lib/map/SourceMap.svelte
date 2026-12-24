<!-- @component Every line of the server's source, lit where a query went; two queries print over each other. -->
<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import type { MapData } from '#lib/data/AtlasFiles.ts';
  import * as Format from '#lib/figures/Format.ts';
  import type { Run } from '#lib/run/Run.ts';
  import FunctionList from './FunctionList.svelte';
  import * as Functions from './Functions.ts';
  import * as LineCounts from './LineCounts.ts';
  import * as MapLayout from './MapLayout.ts';
  import MapSurface from './MapSurface.svelte';
  import MapTip from './MapTip.svelte';
  import SparkLayer from './SparkLayer.svelte';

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
  let measureText = $state.raw<(text: string) => number>();

  const narrow = 640;
  const laneHeight = 19;
  const labelGap = 8;
  const overhang = 4;

  const layout = $derived(
    width === 0 || height === 0 || measureText === undefined
      ? undefined
      : MapLayout.make(atlas.index, {
          width,
          height,
          columnWidth: width < narrow ? 3.5 : 4.5,
          areaGap: width < narrow ? 6 : 10,
          fileGapLines: 8,
          labelWidth: (name) => (measureText?.(name) ?? 0) + labelGap,
          laneHeight,
          overhang: overhang + labelGap,
        })
  );

  const lineOffsets = $derived(MapLayout.lineOffsetsOf(atlas.index.files));

  const lit = $derived(
    runs.map((run) => ({
      lit: LineCounts.litLines(atlas, data.lineCounts, lineOffsets, run.trace),
      events: run.trace.eventCount,
    }))
  );

  const reachedAt = $derived(
    lit.map(
      ({ lit: { lines, firstEvent }, events }) =>
        new Map(Array.from(lines, (line, index) => [line, (firstEvent[index] ?? 0) / events]))
    )
  );

  const isLit = (at: number): boolean =>
    reachedAt.some((reached) => (reached.get(at) ?? Number.POSITIVE_INFINITY) <= clock);

  const usualLetter = 7;

  const measure = (map: HTMLElement) => {
    const pen = document.createElement('canvas').getContext('2d');
    const { fontSize, fontFamily } = getComputedStyle(map);
    const font = `${fontSize} ${fontFamily}`;

    const useFont = (): void => {
      if (pen !== null) pen.font = font;

      measureText = (text) => pen?.measureText(text).width ?? text.length * usualLetter;
    };

    document.fonts.load(font).then(useFont, useFont);
  };

  // WARNING: one pixel stands for several lines, so the one right under the pointer may be a pale one.
  const mouseReach = 1.5;
  const fingerReach = 22;

  const functionAt = (
    place: MapLayout.Place,
    reach: number
  ): { readonly functionIndex: number; readonly line: number } | undefined => {
    if (layout === undefined) return undefined;

    const found =
      MapLayout.nearestLine(layout, place, reach, isLit) ?? MapLayout.lineAt(layout, place);

    if (found === undefined) return undefined;

    const [mostCalled] = Functions.of(atlas)
      .at(found.file, found.line)
      .map((functionIndex) => ({
        functionIndex,
        calls: runs.reduce(
          (total, { trace }) => total + Functions.callsOf(atlas, trace, functionIndex),
          0
        ),
      }))
      .toSorted((one, other) => other.calls - one.calls);

    return mostCalled === undefined
      ? undefined
      : { functionIndex: mostCalled.functionIndex, line: found.line };
  };

  const pointed = $derived(pointer === undefined ? undefined : functionAt(pointer, mouseReach));

  const placeOfEvent = (event: MouseEvent): MapLayout.Place => ({
    x: event.offsetX,
    y: event.offsetY,
  });

  let isListOpen = $state(false);
  let lister = $state.raw<HTMLElement>();

  const wentThrough = ({ totals }: Run): string =>
    `${Format.count(totals.functions)} functions in ${Format.plural(totals.files, 'file', 'files')}`;

  const description = $derived.by(() => {
    const [a, b] = runs;

    if (a === undefined) return 'Map of the server’s source code.';

    return b === undefined
      ? `Map of the server’s source code. The query went through ${wentThrough(a)}.`
      : `Map of the server’s source code. In blue, one query went through ${wentThrough(a)}. In orange, the other went through ${wentThrough(b)}. Lines that both ran are dark.`;
  });
</script>

<div
  {@attach measure}
  class="map"
>
  <div
    class="sheet"
    bind:clientWidth={width}
    bind:clientHeight={height}
  >
    {#if layout !== undefined}
      <MapSurface
        shapes={data.shapes}
        {layout}
        {lit}
        {clock}
        {description}
      />
      {#if isPlaying && runs[0] !== undefined}
        <SparkLayer
          {atlas}
          {layout}
          run={runs[0]}
          {clock}
        />
      {/if}
      <div aria-hidden="true">
        {#each layout.areas as { name, y, label } (name)}
          {const top = $derived(y - (label.lane + 1) * laneHeight)}
          <span
            class="name"
            style:left="{label.textX}px"
            style:top="{top}px"
          >
            {name}
          </span>
          {#if label.lane > 0}
            <span
              class="stem"
              style:left="{label.x}px"
              style:top="{top + laneHeight}px"
              style:height="{label.lane * laneHeight}px"
            ></span>
          {/if}
        {/each}
      </div>
    {/if}
    <div
      class={['absolute inset-0', pointed !== undefined && 'cursor-pointer']}
      aria-hidden="true"
      onpointermove={(event) => {
        pointer = event.pointerType === 'touch' ? undefined : placeOfEvent(event);
      }}
      onpointerleave={() => (pointer = undefined)}
      onclick={(event) => {
        const found = pointed ?? functionAt(placeOfEvent(event), fingerReach);

        if (found === undefined) return;

        // WARNING: the page gives the focus back to what had it, and this map can't have it.
        lister?.focus({ preventScroll: true });
        onOpen?.(found.functionIndex, found.line);
      }}
    ></div>
    {#if pointed !== undefined && pointer !== undefined}
      <MapTip
        {atlas}
        {runs}
        functionIndex={pointed.functionIndex}
        line={pointed.line}
        {pointer}
        {width}
        {height}
      />
    {/if}
  </div>
  {#if runs.length > 0}
    <p class="hint">
      <span class="tap">Tap a {runs.length > 1 ? 'colored' : 'blue'} mark, or</span>
      <button
        bind:this={lister}
        type="button"
        class="lister"
        onclick={() => (isListOpen = true)}
      >
        list the functions
      </button><span class="tap">.</span>
    </p>
  {/if}
</div>

<FunctionList
  {atlas}
  {runs}
  isOpen={isListOpen}
  onPick={(functionIndex) => onOpen?.(functionIndex, atlas.index.lines[functionIndex] ?? 1)}
  onClose={() => (isListOpen = false)}
/>

<style>
  .map {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    font-size: 0.8125rem;
  }

  .sheet {
    position: relative;
    min-height: 0;
    flex-grow: 1;
  }

  .name {
    position: absolute;
    color: var(--color-muted);
    line-height: 1.1875rem;
    white-space: nowrap;
  }

  .stem {
    position: absolute;
    width: 1px;
    background: var(--color-quiet);
  }

  .hint {
    padding-top: 0.5rem;
    color: var(--color-muted);
    font-size: var(--text-label);
  }

  .lister {
    position: relative;
    margin-block: -0.75rem;
    padding-block: 0.75rem;
    text-decoration: underline;
    text-decoration-color: var(--color-quiet);
    text-underline-offset: 0.25em;
  }

  @media (hover: hover) {
    .hint {
      padding: 0;
    }

    .tap {
      display: none;
    }

    .lister {
      position: absolute;
      bottom: 0.5rem;
      left: 0.5rem;
      min-height: 2.75rem;
      margin: 0;
      padding: 0.125rem 1rem 0;
      border: 2px solid var(--color-ink);
      border-radius: var(--radius-control);
      background: var(--color-paper);
      color: var(--color-ink);
      font-weight: 700;
      text-decoration: none;
    }

    .lister::first-letter {
      text-transform: uppercase;
    }

    /* It shows itself to the keyboard only; those with a mouse have the marks. */
    .lister:not(:focus-visible) {
      clip-path: inset(50%);
      pointer-events: none;
    }
  }
</style>
