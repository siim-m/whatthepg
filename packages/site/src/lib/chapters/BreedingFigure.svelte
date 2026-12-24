<!-- @component Asks for the place that holds an item, one table further out each time. -->
<script lang="ts">
  import Button from '#lib/controls/Button.svelte';
  import Slider from '#lib/controls/Slider.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import * as Breeding from './Breeding.ts';

  const { facts }: { readonly facts: Breeding.Facts } = $props();

  const lab = getLab();

  let tables = $state(6);
  let measured = $state.raw<Breeding.Point>();
  let rolls = $state.raw<Breeding.Facts['seeds']>([]);
  let wait: ReturnType<typeof setTimeout> | undefined;
  let isRolling = $state(false);
  let isRunning = $state(false);

  const settleAfter = 250;

  const recorded = $derived(facts.points.find((candidate) => candidate.tables === tables));
  const isLive = $derived(measured?.tables === tables);
  const point = $derived(isLive ? measured : recorded);
  const mostPairs = $derived(Math.max(...facts.points.map(({ pairs }) => pairs)));

  const slide = (value: number): void => {
    tables = value;
    clearTimeout(wait);

    if (lab.engine._tag !== 'Ready') return;

    isRunning = true;
    wait = setTimeout(async () => {
      measured = (await Breeding.measureAt(await lab.atlas(), lab, value)).point;

      if (value === tables) isRunning = false;
    }, settleAfter);
  };

  const roll = async (): Promise<void> => {
    if (lab.engine._tag !== 'Ready') {
      const next = facts.seeds[rolls.length % facts.seeds.length];

      if (next !== undefined) rolls = [...rolls, next];

      return;
    }

    isRolling = true;

    try {
      const seed = Number(Math.random().toFixed(3));

      rolls = [...rolls, { seed, cost: await Breeding.costOfSeed(lab, seed, facts.threshold) }];
      await lab.run(Breeding.session, 'RESET geqo_seed', { isRecorded: false });
    } finally {
      isRolling = false;
    }
  };

  const lastRoll = $derived(rolls.at(-1));

  const costs = $derived([
    facts.searchedCost,
    ...facts.seeds.map(({ cost }) => cost),
    ...rolls.map(({ cost }) => cost),
  ]);

  const highest = $derived(Math.max(...costs));
  const lowest = $derived(Math.min(...costs) - 1);
  const placeOf = $derived((cost: number) => `${((cost - lowest) / (highest - lowest)) * 100}%`);
</script>

<div class="rounded-sign border-ink border-2 p-5 sm:p-7">
  <p class="text-[1.375rem] leading-snug font-extrabold sm:text-[1.75rem]">
    Which {Breeding.places[tables - 1]?.name} is item 42 in?
  </p>
  <p class="text-muted mt-2 min-h-12 font-mono text-[0.9375rem] leading-relaxed">
    {Breeding.places
      .slice(0, tables)
      .map(({ name }) => name)
      .join(', ')}
  </p>
  <Slider
    label="Tables to join"
    min={2}
    max={Breeding.places.length}
    value={tables}
    text="{tables} tables, up to {Breeding.places[tables - 1]?.name}"
    ink={point?.isBred === true ? 'orange' : 'blue'}
    onSlide={slide}
  />
  {#if point !== undefined}
    <p class="tabular mt-3 text-[1.0625rem] font-semibold">
      {tables} tables: {Format.count(point.pairs)} joins considered,
      {Format.duration(point.milliseconds)}
      to plan
    </p>
  {/if}
  <ol
    class="mt-4 flex h-52 items-end gap-1 sm:gap-2"
    aria-label="Joins considered for each number of tables"
  >
    {#each facts.points as candidate (candidate.tables)}
      <li class="flex h-full flex-1 flex-col justify-end text-center">
        <span class="tabular text-[0.8125rem] max-sm:hidden">{Format.count(candidate.pairs)}</span>
        <span
          class={[
            'mt-0.5 block',
            candidate.isBred ? 'bg-orange' : 'bg-blue',
            candidate.tables !== tables && 'opacity-35',
          ]}
          style:height="max(3px, {(candidate.pairs / mostPairs) * 82}%)"
        ></span>
        <span class="tabular text-label text-muted mt-1.5">{candidate.tables}</span>
      </li>
    {/each}
  </ol>
  <Provenance
    {isLive}
    {isRunning}
  />

  {#if tables >= facts.threshold}
    <div class="border-rule mt-6 border-t pt-5">
      <div class="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button
          isPrimary
          isDisabled={isRolling}
          onPress={() => void roll()}
        >
          Breed another plan
        </Button>
        <p class="tabular pt-0.5 text-[1.0625rem]">
          {#if lastRoll === undefined}
            Same twelve tables, different luck
          {:else}
            Seed {lastRoll.seed} gives a plan that costs {lastRoll.cost.toFixed(2)}
          {/if}
        </p>
      </div>
      <div
        class="relative mt-6 h-16"
        aria-hidden="true"
      >
        <div class="bg-rule absolute inset-x-0 top-5 h-0.5"></div>
        <div
          class="bg-blue absolute top-0 h-10 w-1 -translate-x-1/2"
          style:left={placeOf(facts.searchedCost)}
        ></div>
        <span
          class="text-label text-blue absolute top-10.5 font-bold"
          style:left={placeOf(facts.searchedCost)}
        >
          Searching finds {facts.searchedCost.toFixed(2)}
        </span>
        {#each rolls as { cost }, index (index)}
          <span
            class={[
              'absolute top-5 size-4 -translate-1/2 rounded-full border-2 border-paper bg-orange',
              index === rolls.length - 1 && 'size-6!',
            ]}
            style:left={placeOf(cost)}
          ></span>
        {/each}
      </div>
    </div>
  {/if}
</div>
