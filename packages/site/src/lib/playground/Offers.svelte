<!-- @component Every way to get the rows that the planner put a price on, and what beat it. -->
<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import * as Run from '#lib/run/Run.ts';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly run: Run.Run;
  }

  const { atlas, run }: Props = $props();

  const maxShown = 40;
  const offers = $derived(Run.paths(atlas, run));

  const targetNames = new Map([
    ['UPPERREL_SETOP', 'combined rows'],
    ['UPPERREL_PARTIAL_GROUP_AGG', 'partial groups'],
    ['UPPERREL_GROUP_AGG', 'groups'],
    ['UPPERREL_WINDOW', 'window'],
    ['UPPERREL_PARTIAL_DISTINCT', 'partial distinct'],
    ['UPPERREL_DISTINCT', 'distinct rows'],
    ['UPPERREL_ORDERED', 'sorted rows'],
    ['UPPERREL_FINAL', 'result'],
  ]);
</script>

<table class="tabular text-label w-full text-left">
  <thead class="text-muted">
    <tr>
      <th class="pb-1 font-normal">For</th>
      <th class="pb-1 font-normal">Offer</th>
      <th class="pb-1 text-right font-normal">Price</th>
      <th class="pb-1 pl-4 font-normal">Kept</th>
    </tr>
  </thead>
  <tbody>
    {#each offers.slice(0, maxShown) as offer, index (index)}
      {const isOut = $derived(offer.rejected || offer.replacedBy !== undefined)}
      <tr class={['border-t border-rule align-baseline', isOut && 'text-muted']}>
        <td class="py-1 pr-3">{targetNames.get(offer.target) ?? offer.target}</td>
        <td class="py-1 pr-3">
          {offer.node.replace(/^T_/u, '').replaceAll(/(?<=[a-z])(?=[A-Z])/gu, ' ')}
          {#if offer.index !== undefined}
            <span class="font-mono text-[0.8125rem]">{offer.index}</span>
          {/if}
        </td>
        <td class="py-1 text-right">{offer.total.toFixed(2)}</td>
        <td class="py-1 pl-4">{offer.isCheapest ? 'Cheapest' : isOut ? 'No' : 'Yes'}</td>
      </tr>
    {/each}
  </tbody>
</table>
{#if offers.length > maxShown}
  <p class="text-label text-muted mt-2">And {offers.length - maxShown} more</p>
{/if}
