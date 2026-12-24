<!-- @component What the planner expects each of the two plans to cost, for every LIMIT. -->
<script lang="ts">
  import * as LimitCliff from './LimitCliff.ts';

  interface Props {
    readonly points: ReadonlyArray<LimitCliff.Point>;
    readonly limit: number;
  }

  const { points, limit }: Props = $props();

  let width = $state(0);

  const height = 230;
  const bottom = 30;
  const top = 34;

  const knobInset = 14;

  const highest = $derived(Math.max(...points.flatMap(({ walk, sort }) => [walk, sort])));
  const first = $derived(points[0]?.limit ?? 1);
  const last = $derived(points.at(-1)?.limit ?? 1);

  const x = $derived(
    (value: number) => knobInset + ((value - first) / (last - first)) * (width - 2 * knobInset)
  );

  const y = $derived(
    (cost: number) => height - bottom - (cost / highest) * (height - bottom - top)
  );

  const lineOf = (key: 'walk' | 'sort'): string =>
    points.map((point) => `${x(point.limit)},${y(point[key])}`).join(' ');

  const current = $derived(points.find((point) => point.limit === limit));
  const crossing = $derived(points.findLast(LimitCliff.isSlow)?.limit ?? 0);
</script>

<div
  class="mt-2"
  bind:clientWidth={width}
>
  {#if width > 0 && current !== undefined}
    <svg
      {width}
      {height}
      role="img"
      aria-label="Expected cost of both plans by LIMIT"
    >
      <line
        x1={knobInset}
        x2={width - knobInset}
        y1={height - bottom}
        y2={height - bottom}
        class="stroke-rule"
        stroke-width="2"
      />
      <line
        x1={x(crossing + 0.5)}
        x2={x(crossing + 0.5)}
        y1={top}
        y2={height - bottom}
        class="stroke-quiet"
        stroke-width="2"
        stroke-dasharray="2 5"
      />
      <polyline
        points={lineOf('sort')}
        fill="none"
        class="stroke-blue"
        stroke-width="4"
      />
      <polyline
        points={lineOf('walk')}
        fill="none"
        class="stroke-orange"
        stroke-width="4"
      />
      <line
        x1={x(limit)}
        x2={x(limit)}
        y1={top - 12}
        y2={height - bottom}
        class="stroke-ink"
        stroke-width="2"
      />
      {#each
        [
          { key: 'walk', ink: 'fill-orange' },
          { key: 'sort', ink: 'fill-blue' },
        ] as const as { key, ink } (key)
      }
        <circle
          cx={x(limit)}
          cy={y(current[key])}
          r="7"
          class={['stroke-paper', ink]}
          stroke-width="3"
        />
      {/each}
      <text
        x={x(last) - 4}
        y={y(points.at(-1)?.sort ?? 0) + 24}
        text-anchor="end"
        class="name fill-blue"
      >
        Sort
      </text>
      <text
        x={x(last) - 4}
        y={y(points.at(-1)?.walk ?? 0) - 10}
        text-anchor="end"
        class="name fill-orange-deep"
      >
        Walk
      </text>
      <text
        x={knobInset}
        y={height - 8}
        class="axis"
      >
        LIMIT {first}
      </text>
      <text
        x={width - knobInset}
        y={height - 8}
        text-anchor="end"
        class="axis"
      >
        LIMIT {last}
      </text>
    </svg>
    <p class="tabular text-label mt-1">
      Expected cost: walk {current.walk.toFixed(2)}, sort {current.sort.toFixed(2)}
    </p>
  {/if}
</div>

<style>
  .name {
    font-size: 1rem;
    font-weight: 800;
  }

  .axis {
    fill: var(--color-muted);
    font-size: 0.875rem;
  }
</style>
