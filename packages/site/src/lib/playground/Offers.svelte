<!-- @component The ways to get the rows that the planner put a price on, and what beat them. -->
<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import type { PathOffer } from '@wyq/trace/Probe';
  import * as Format from '#lib/figures/Format.ts';
  import * as Look from '#lib/run/Look.ts';
  import * as Run from '#lib/run/Run.ts';
  import { targetOf, titleOf } from './OfferTitle.ts';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly run: Run.Run;
  }

  const { atlas, run }: Props = $props();

  const maxShown = 40;
  const offers = $derived(Run.paths(atlas, run));
  const weighed = $derived(Look.callsOf(atlas, run.trace, 'add_path'));

  const shown = $derived(offers.slice(0, maxShown));

  // SYNC: STD_FUZZ_FACTOR in Postgres' pathnode.c makes prices within 1% of each other equal.
  const hasTie = $derived(
    shown.some(
      (offer) =>
        isOut(offer) &&
        shown.some(
          (winner) =>
            winner.isCheapest &&
            winner.rel === offer.rel &&
            winner.disabled === offer.disabled &&
            winner.total > offer.total &&
            offer.needs.length === 0
        )
    )
  );

  const isOut = (offer: PathOffer): boolean => offer.rejected || offer.replacedBy !== undefined;

  const fateOf = (offer: PathOffer): string => {
    if (offer.isCheapest) return 'Cheapest';

    return isOut(offer) ? 'No' : 'Yes';
  };
</script>

{#snippet name(text: string)}
  {#each text.split(/(?<=_)/u) as piece, at (at)}{piece}<wbr />{/each}
{/snippet}

{#if offers.length > 0}
  <h4 class="mt-8 mb-2 text-[1.0625rem] font-bold">What the planner was offered</h4>
  <div class="overflow-x-auto">
    <table class="tabular text-label w-full text-left">
      <thead class="text-muted">
        <tr>
          <th class="pr-3 pb-1 font-normal">For</th>
          <th class="pb-1 font-normal">Offer</th>
          <th class="pb-1 pl-3 text-right font-normal">Price</th>
          <th class="pb-1 pl-3 font-normal sm:pl-4">Kept</th>
        </tr>
      </thead>
      <tbody>
        {#each shown as offer, index (index)}
          <tr class={['border-rule border-t align-baseline', isOut(offer) && 'text-muted']}>
            <td class="py-1 pr-3">{@render name(targetOf(offer))}</td>
            <td class="py-1">
              {titleOf(offer)}
              {#if offer.index !== undefined}
                <span class="font-mono text-[0.8125rem]">{@render name(offer.index)}</span>
              {/if}
              {#if offer.needs.length > 0}
                <span class="text-muted">for each row of {offer.needs.join(' and ')}</span>
              {/if}
              {#if offer.disabled > 0}
                <span class="text-muted">
                  ({Format.plural(offer.disabled, 'disabled step', 'disabled steps')})
                </span>
              {/if}
            </td>
            <td class="py-1 pl-3 text-right">{offer.total.toFixed(2)}</td>
            <td class="py-1 pl-3 sm:pl-4">{fateOf(offer)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  {#if offers.length > maxShown}
    <p class="text-label text-muted mt-2">And {Format.count(offers.length - maxShown)} more</p>
  {/if}
  {#if hasTie}
    <p class="text-label text-muted mt-2">Prices within 1% of each other count as equal.</p>
  {/if}
  {#if weighed > offers.length}
    <p class="text-label text-muted mt-2">
      Postgres weighed {Format.count(weighed)} paths. The first {Format.count(offers.length)} were
      recorded.
    </p>
  {/if}
{/if}
