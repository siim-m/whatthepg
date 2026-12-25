<!-- @component Drags the LIMIT and shows what each plan would cost, which one won, and what it read. -->
<script lang="ts">
  import Slider from '#lib/controls/Slider.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import Sql from '#lib/figures/Sql.svelte';
  import { strict } from '#lib/run/Strict.ts';
  import { Task } from '#lib/run/Task.svelte.ts';
  import CostLines from './CostLines.svelte';
  import * as LimitCliff from './LimitCliff.ts';

  const { facts }: { readonly facts: LimitCliff.Facts } = $props();

  const lab = getLab();
  const task = new Task();
  const settleAfter = 220;

  let limit = $state(10);
  let measured = $state.raw<LimitCliff.Point>();

  const recorded = $derived(facts.points.find((point) => point.limit === limit));
  const point = $derived(measured?.limit === limit ? measured : recorded);
  const isSlow = $derived(point !== undefined && LimitCliff.isSlow(point));

  const slide = (value: number): void => {
    limit = value;

    if (lab.engine._tag !== 'Ready') return;

    task.start(async () => {
      measured = await LimitCliff.measureAt(await lab.atlas(), strict(lab), value);
    }, settleAfter);
  };

  const share = (orders: number): string => `${(orders / facts.orders) * 100}%`;
</script>

<div class="rounded-sign border-ink overflow-hidden border-2">
  <p
    class="border-rule bg-ground border-b px-5 py-4 font-mono text-[0.9375rem] leading-relaxed sm:px-7"
  >
    <Sql text={LimitCliff.sql} />
    <span class="tabular font-bold whitespace-nowrap">LIMIT {limit}</span>
  </p>
  <div class="p-5 sm:p-7">
    <Slider
      label="LIMIT"
      min={1}
      max={LimitCliff.maxLimit}
      value={limit}
      text="LIMIT {limit}"
      ink={isSlow ? 'orange' : 'blue'}
      onSlide={slide}
    />
    <CostLines
      points={facts.points}
      {limit}
    />

    {#if point !== undefined}
      <p class="tabular mt-8 text-[1.0625rem] font-semibold">
        {isSlow ? 'Walks through orders' : 'Sorts the recent orders'}:
        {Format.duration(point.milliseconds)}, {Format.count(point.rowsRead)} orders read
      </p>
      <div class="bg-ground relative mt-3 h-12 overflow-hidden rounded-[0.1875rem]">
        <div
          class={['read absolute inset-y-0', isSlow ? 'bg-orange' : 'bg-blue']}
          style:left={isSlow ? '0' : share(facts.firstMatch)}
          style:width={share(point.rowsRead)}
        ></div>
        <div
          class="bg-ink absolute bottom-0 h-1.5"
          style:left={share(facts.firstMatch)}
          style:right="0"
        ></div>
      </div>
      <p class="tabular text-label text-muted mt-2 max-w-[46rem]">
        The bar is all {Format.count(facts.orders)} orders by id, oldest on the left. The black mark
        in the bottom right corner is the {Format.count(facts.matches)} you want, from order
        {Format.count(facts.firstMatch)} on.
      </p>
    {/if}
    <Provenance
      isLive={measured?.limit === limit}
      isRunning={task.isRunning}
      failure={task.failure}
    />
  </div>
</div>

<style>
  .read {
    transition:
      width 0.35s ease-out,
      left 0.35s ease-out;
  }

  @media (prefers-reduced-motion: reduce) {
    .read {
      transition: none;
    }
  }
</style>
