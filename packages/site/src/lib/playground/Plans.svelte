<!-- @component The plans of one run, and what the planner chose them from. -->
<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import * as Format from '#lib/figures/Format.ts';
  import type { Run } from '#lib/run/Run.ts';
  import Offers from './Offers.svelte';
  import PlanTree from './PlanTree.svelte';

  const { atlas, run }: { readonly atlas: Atlas.Atlas; readonly run: Run } = $props();

  // WARNING: a loop in PL/pgSQL can run tens of thousands of plans.
  const maxShown = 10;
</script>

{#if run.plans.length === 0}
  <p class="text-[1.0625rem]">
    {run.reply.error === undefined
      ? 'This statement has no plan.'
      : 'This statement failed before it finished, so it left no plan.'}
  </p>
{:else}
  <ul class="space-y-5">
    {#each run.plans.slice(0, maxShown) as plan, index (index)}
      <PlanTree node={plan} />
    {/each}
  </ul>
  {#if run.plans.length > maxShown}
    <p class="text-label text-muted mt-4">And {Format.count(run.plans.length - maxShown)} more</p>
  {/if}
{/if}
<Offers
  {atlas}
  {run}
/>
