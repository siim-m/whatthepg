<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import type { Experiment } from './Experiment.svelte.ts';

  const { demo }: { readonly demo: Experiment } = $props();
  const steps = $derived(demo.steps);
</script>

<div class="trail">
  <button
    class="text-link"
    disabled={demo.busy}
    onclick={demo.back}
  >
    <Icon
      name="left"
      size={18}
    />Back
  </button>
  {#if steps.includes(demo.step) && (demo.name !== 'limit' || demo.report?.classic)}
    <span>{steps.indexOf(demo.step) + 1} of {steps.length}</span>
  {/if}
</div>

<style>
  .trail {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .trail button {
    gap: 4px;
  }
  .trail span {
    font-size: 14px;
    line-height: 1.15;
    color: var(--soft);
    padding-left: 15px;
    border-left: 1px solid var(--rule);
    white-space: nowrap;
  }
  @media (max-width: 600px) {
    .trail {
      gap: 10px;
    }
    .trail span {
      padding-left: 10px;
      font-size: 13px;
    }
  }
</style>
