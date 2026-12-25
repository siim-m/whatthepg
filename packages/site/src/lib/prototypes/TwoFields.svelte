<!-- @component All orders twice: what each of the two limits had to read. -->
<script lang="ts">
  import type * as LimitCliff from '#lib/chapters/LimitCliff.ts';
  import * as Format from '#lib/figures/Format.ts';
  import OrdersField from './OrdersField.svelte';

  const { facts }: { readonly facts: LimitCliff.Facts } = $props();

  const sides = $derived([
    { scene: 'Sort', limit: facts.lastSlow + 1, point: facts.points[facts.lastSlow] },
    { scene: 'Walk', limit: facts.lastSlow, point: facts.points[facts.lastSlow - 1] },
  ] as const);
</script>

<div class="mt-4 grid grid-cols-2 gap-4 sm:gap-6">
  {#each sides as { scene, limit, point } (scene)}
    <figure>
      <OrdersField
        {facts}
        {scene}
        aspect={1.4}
      />
      <figcaption class="text-label mt-2">
        <strong>LIMIT {limit}</strong> reads {Format.count(point?.rowsRead ?? 0)}
      </figcaption>
    </figure>
  {/each}
</div>
<p class="text-label text-muted mt-2">
  Each dot is one of {Format.count(facts.orders)} orders, the oldest at the top. The recent ones you
  want are in the last rows.
</p>
