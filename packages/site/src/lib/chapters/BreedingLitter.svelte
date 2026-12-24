<!-- @component Breeds plans for one query from other seeds, and sets their costs side by side. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import { strict } from '#lib/run/Strict.ts';
  import { Task } from '#lib/run/Task.svelte.ts';
  import * as Breeding from './Breeding.ts';

  const { litter }: { readonly litter: Breeding.Litter } = $props();

  const lab = getLab();
  const task = new Task();

  let bred = $state.raw(untrack(() => litter.plans.slice(0, 1)));

  const breed = (): void => {
    if (lab.engine._tag !== 'Ready') {
      const next = litter.plans[bred.length % litter.plans.length];

      if (next !== undefined) bred = [...bred, next];

      return;
    }

    task.start(async () => {
      const seed = Number(Math.random().toFixed(3));
      const cost = await Breeding.costOfSeed(strict(lab), seed, litter.tables);

      bred = [...bred, { seed, cost }];
    });
  };

  const last = $derived(bred.at(-1));

  const costs = $derived([
    litter.searched.cost,
    ...[...litter.plans, ...bred].map(({ cost }) => cost),
  ]);

  const highest = $derived(Math.max(...costs));
  const lowest = $derived(Math.min(...costs));
  const placeOf = $derived((cost: number) => `${((cost - lowest) / (highest - lowest)) * 100}%`);
</script>

<div class="border-rule mt-6 border-t pt-5">
  <div class="flex flex-wrap items-center gap-x-5 gap-y-3">
    <Button
      isPrimary
      isDisabled={task.isRunning}
      onPress={breed}
    >
      Breed another plan
    </Button>
    <p
      class="tabular pt-0.5 text-[1.0625rem]"
      role="status"
    >
      {#if task.failure !== undefined}
        <span class="text-orange-deep">{task.failure}</span>
      {:else if last !== undefined}
        Seed {last.seed}{last.seed === 0 ? ', the default,' : ''} gives a plan that costs
        {last.cost.toFixed(2)}
      {/if}
    </p>
  </div>
  <p class="text-label mt-6 font-semibold">Cost of the plans, cheaper to the left</p>
  <div
    class="relative mx-3 mt-4 h-16"
    aria-hidden="true"
  >
    <div class="bg-rule absolute inset-x-0 top-5 h-0.5"></div>
    <div
      class="bg-blue absolute top-0 h-10 w-1 -translate-x-1/2"
      style:left={placeOf(litter.searched.cost)}
    ></div>
    <span
      class="text-label text-blue absolute top-10.5 -ml-0.5 font-bold"
      style:left={placeOf(litter.searched.cost)}
    >
      A full search finds {litter.searched.cost.toFixed(2)}
    </span>
    {#each bred as { cost }, index (index)}
      <span
        class={[
          'absolute top-5 size-4 -translate-1/2 rounded-full border-2 border-paper bg-orange',
          index === bred.length - 1 && 'size-6!',
        ]}
        style:left={placeOf(cost)}
      ></span>
    {/each}
  </div>
</div>
