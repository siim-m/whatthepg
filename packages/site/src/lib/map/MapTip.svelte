<!-- @component Says which function is under the pointer, and how often each query called it. -->
<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import * as Format from '#lib/figures/Format.ts';
  import type { Run } from '#lib/run/Run.ts';
  import * as Functions from './Functions.ts';
  import type { Place } from './MapLayout.ts';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly runs: ReadonlyArray<Run>;
    readonly functionIndex: number;
    readonly line: number;
    readonly pointer: Place;
    /** The map's size, which the tip stays within. */
    readonly width: number;
    readonly height: number;
  }

  const { atlas, runs, functionIndex, line, pointer, width, height }: Props = $props();

  const distance = 18;

  let tipWidth = $state(0);
  let tipHeight = $state(0);

  const calls = $derived(runs.map(({ trace }) => Functions.callsOf(atlas, trace, functionIndex)));
  const hasRoomBelow = $derived(pointer.y + distance + tipHeight <= height);

  const describe = (count: number): string =>
    count === 0 ? 'Not called' : `Called ${Format.plural(count, 'time', 'times')}`;
</script>

<div
  class="tip"
  style:left="{Math.max(0, Math.min(pointer.x, width - tipWidth))}px"
  style:top="{hasRoomBelow ? pointer.y + distance : pointer.y - distance / 2 - tipHeight}px"
  bind:offsetWidth={tipWidth}
  bind:offsetHeight={tipHeight}
>
  <span class="font-mono font-bold">{Atlas.nameOf(atlas, functionIndex)}()</span>
  <span class="font-mono">{Atlas.pathOf(atlas, functionIndex)}:{line}</span>
  {#if runs.length > 1}
    <span class="calls">
      {#each calls as count, index (index)}
        <span class={['board', index === 0 ? 'board-a' : 'board-b']}>{describe(count)}</span>
      {/each}
    </span>
  {:else if runs.length === 1}
    <span class="tabular">{describe(calls[0] ?? 0)}</span>
  {/if}
</div>

<style>
  .tip {
    position: absolute;
    z-index: 10;
    display: grid;
    gap: 0.125rem;
    padding: 0.5rem 0.75rem 0.375rem;
    border-radius: var(--radius-control);
    background: var(--color-ink);
    color: var(--color-paper);
    font-size: 0.8125rem;
    font-variant-ligatures: none;
    pointer-events: none;
    white-space: nowrap;
  }

  .calls {
    display: flex;
    gap: 0.375rem;
    padding-block: 0.1875rem 0.125rem;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }

  .board {
    padding: 0.1875rem 0.5rem 0.0625rem;
    border-radius: 0.25rem;
  }

  .board-a {
    background: var(--color-blue);
    color: var(--color-paper);
  }

  .board-b {
    background: var(--color-orange);
    color: var(--color-ink);
  }
</style>
