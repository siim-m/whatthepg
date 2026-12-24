<!-- @component Drags the LIMIT and shows what each plan would cost, which one won, and what it read. -->
<script lang="ts">
  import Slider from '#lib/controls/Slider.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import CostLines from './CostLines.svelte';
  import * as LimitCliff from './LimitCliff.ts';

  const { facts }: { readonly facts: LimitCliff.Facts } = $props();

  const lab = getLab();
  const settleAfter = 220;

  let limit = $state(10);
  let measured = $state.raw<LimitCliff.Point>();
  let isRunning = $state(false);
  let wait: ReturnType<typeof setTimeout> | undefined;

  const recorded = $derived(facts.points.find((point) => point.limit === limit));
  const point = $derived(measured?.limit === limit ? measured : recorded);
  const isSlow = $derived(point !== undefined && LimitCliff.isSlow(point));

  const slide = (value: number): void => {
    limit = value;
    clearTimeout(wait);

    if (lab.engine._tag !== 'Ready') return;

    isRunning = true;
    wait = setTimeout(async () => {
      measured = await LimitCliff.measureAt(await lab.atlas(), lab, value);

      if (value === limit) isRunning = false;
    }, settleAfter);
  };

  const share = (orders: number): string => `${(orders / facts.orders) * 100}%`;
</script>

<div class="rounded-sign border-ink border-2 p-5 sm:p-7">
  <div class="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
    <p class="font-mono text-[1.375rem] font-bold sm:text-[1.75rem]">LIMIT {limit}</p>
    {#if point !== undefined}
      <p class="tabular text-[1.0625rem] font-semibold">
        {isSlow ? 'Walks through orders' : 'Sorts the recent orders'}:
        {Format.duration(point.milliseconds)}, {Format.count(point.rowsRead)} orders read
      </p>
    {/if}
  </div>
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

  <p class="text-label mt-8 font-semibold">
    All {Format.count(facts.orders)} orders by id, oldest on the left
  </p>
  <div class="bg-ground relative mt-2 h-12 overflow-hidden rounded-[0.1875rem]">
    {#if point !== undefined}
      <div
        class={['read absolute inset-y-0', isSlow ? 'bg-orange' : 'bg-blue']}
        style:left={isSlow ? '0' : share(facts.firstMatch)}
        style:width={share(point.rowsRead)}
      ></div>
    {/if}
    <div
      class="bg-ink absolute bottom-0 h-1.5"
      style:left={share(facts.firstMatch)}
      style:right="0"
    ></div>
  </div>
  <p class="tabular text-label text-muted mt-2">
    {isSlow
      ? `Reads ${Format.count(point?.rowsRead ?? 0)} orders to find ${limit}. The ones you want start at order ${Format.count(facts.firstMatch)}, by the black line at the far right.`
      : `Goes straight to the ${Format.count(facts.matches)} orders at the far right.`}
  </p>
  <Provenance
    isLive={measured?.limit === limit}
    {isRunning}
  />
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
