<!-- @component How many joins the planner considers for each number of tables, by the method it uses. -->
<script lang="ts">
  import * as Format from '#lib/figures/Format.ts';
  import type * as Breeding from './Breeding.ts';

  interface Props {
    readonly facts: Breeding.Facts;
    readonly tables: number;
  }

  const { facts, tables }: Props = $props();

  const most = $derived(Math.max(...facts.points.map(({ pairs }) => pairs)));

  const barsFor = ({ tables: count, pairs, isBred }: Breeding.Point) => {
    const searched = facts.litters.find((litter) => litter.tables === count)?.searched.pairs;

    return [
      ...(searched === undefined ? [] : [{ pairs: searched, ink: 'bg-blue' }]),
      { pairs, ink: isBred ? 'bg-orange' : 'bg-blue' },
    ];
  };
</script>

<ol
  class="tabular mt-7 flex gap-1 sm:gap-2"
  aria-label="Joins considered for each number of tables"
>
  {#each facts.points as point (point.tables)}
    <li class="flex-1 text-center">
      <span class="flex h-44 items-end gap-0.5">
        {#each barsFor(point) as { pairs, ink } (ink)}
          <span
            class="relative flex-1"
            style:height="max(3px, {(pairs / most) * 100}%)"
          >
            <span
              class="absolute bottom-full left-1/2 -translate-x-1/2 text-[0.8125rem] max-sm:sr-only"
            >
              {Format.count(pairs)}
            </span>
            <span
              class={['absolute inset-0', ink, point.tables !== tables && 'opacity-35']}
              aria-hidden="true"
            ></span>
          </span>
        {/each}
      </span>
      <span class="text-label text-muted mt-1.5 block">{point.tables}</span>
    </li>
  {/each}
</ol>
<p class="text-label mt-2 flex flex-wrap gap-x-5">
  <span><span class="key bg-blue"></span>Joins in a full search</span>
  <span><span class="key bg-orange"></span>Joins that Postgres considers instead</span>
</p>

<style>
  .key {
    display: inline-block;
    width: 0.6875rem;
    height: 0.6875rem;
    margin-right: 0.4375rem;
  }
</style>
