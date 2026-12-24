<!-- @component Asks for the place that holds an item, one table further out each time. -->
<script lang="ts">
  import Slider from '#lib/controls/Slider.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import { strict } from '#lib/run/Strict.ts';
  import { Task } from '#lib/run/Task.svelte.ts';
  import * as Breeding from './Breeding.ts';
  import BreedingBars from './BreedingBars.svelte';
  import BreedingLitter from './BreedingLitter.svelte';

  const { facts }: { readonly facts: Breeding.Facts } = $props();

  const lab = getLab();
  const task = new Task();

  let tables = $state(6);
  let measured = $state.raw<Breeding.Point>();

  const settleAfter = 250;

  const recorded = $derived(facts.points.find((candidate) => candidate.tables === tables));
  const isLive = $derived(measured?.tables === tables);
  const point = $derived(isLive ? measured : recorded);
  const litter = $derived(facts.litters.find((candidate) => candidate.tables === tables));

  const slide = (value: number): void => {
    tables = value;

    if (lab.engine._tag !== 'Ready') return;

    task.start(async () => {
      measured = (await Breeding.measureAt(await lab.atlas(), strict(lab), value)).point;
    }, settleAfter);
  };
</script>

<div class="rounded-sign border-ink border-2 p-5 sm:p-7">
  <p class="text-[clamp(1.125rem,5.2vw,1.75rem)] font-extrabold whitespace-nowrap">
    Which {Breeding.places[tables - 1]?.name} is item 42 in?
  </p>
  <Slider
    label="Tables to join"
    min={2}
    max={Breeding.places.length}
    value={tables}
    text="{tables} tables, up to {Breeding.places[tables - 1]?.name}"
    ink={litter === undefined ? 'blue' : 'orange'}
    onSlide={slide}
  />
  <p
    class="text-muted mt-2 min-h-25 font-mono text-[0.9375rem] leading-relaxed sm:min-h-12 lg:min-h-0"
  >
    {Breeding.places
      .slice(0, tables)
      .map(({ name }) => name)
      .join(', ')}
  </p>
  {#if point !== undefined}
    <p class="tabular mt-3 min-h-13 text-[1.0625rem] font-semibold sm:min-h-0">
      {tables} tables: {Format.plural(point.pairs, 'join', 'joins')} considered,
      <span class="whitespace-nowrap">{Format.duration(point.milliseconds)} to plan</span>
    </p>
  {/if}
  <BreedingBars
    {facts}
    {tables}
  />
  <Provenance
    {isLive}
    isRunning={task.isRunning}
    failure={task.failure}
  />
  {#if litter !== undefined}
    {#key tables}<BreedingLitter {litter} />{/key}
  {/if}
</div>
