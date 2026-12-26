<script lang="ts">
  import { sides } from '#lib/debugger/Desk.svelte.ts';
  import CostLine from './CostLine.svelte';
  import Costs from './Costs.svelte';
  import type { Experiment } from './Experiment.svelte.ts';

  const { demo, final }: { readonly demo: Experiment; readonly final: boolean } = $props();
  const proof = $derived(demo.proof);
  const is34 = $derived(demo.side === 1);
  const test = $derived(is34 ? proof?.final : proof?.reverse);
  const file = $derived(test?.call.source.path.split('/').at(-1));
</script>

<div class="plate">
  {#if proof && test}
    {#if !final}
      <Costs
        {demo}
        {proof}
      />
    {:else}
      <div class="plate-head">
        <div
          class="toggle"
          role="group"
          aria-label="Choose a query"
        >
          {#each sides as side (side)}
            <button
              aria-pressed={demo.side === side}
              onclick={() => (demo.side = side)}
            >
              LIMIT {33 + side}
            </button>
          {/each}
        </div>
        <span class="spacer"></span>
        <span class="mono">{file}</span>
      </div>
      <CostLine
        {test}
        saved={demo.saved}
        inspect={(event) => demo.inspectStep(demo.side, event)}
      />
    {/if}
  {:else}
    <div class="unavailable">
      {#if demo.pendingProof}
        <div
          class="busy"
          role="status"
        >
          <span class="spinner"></span>Reading the recorded comparisons…
        </div>
      {:else}
        <p>{demo.proofError}</p>
        <button
          class="secondary"
          onclick={demo.prove}
        >
          Retry
        </button>
        <button
          class="quiet"
          onclick={() => demo.inspectStep(1)}
        >
          Open debugger
        </button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .toggle {
    border: 1px solid var(--rule);
    background: var(--base);
    border-radius: 7px;
    display: flex;
    padding: 3px;
  }
  .toggle button {
    border-radius: 4px;
    min-height: 30px;
    font: 550 14px/1.3 var(--mono);
    padding: 4px 11px;
    letter-spacing: -0.35px;
  }
  .toggle button[aria-pressed='true'] {
    color: var(--ink);
    box-shadow: inset 0 0 0 1px var(--rule);
    background: var(--raised);
  }
  .unavailable {
    padding: 32px;
    min-height: 240px;
    color: var(--muted);
    font-size: 16px;
    line-height: 1.5;
  }
  .unavailable p {
    margin-bottom: 20px;
  }
  @media (max-width: 600px) {
    .toggle button {
      font-size: 12.5px;
      padding-inline: 8px;
    }
  }
  @media (max-width: 365px) {
    .toggle button {
      font-size: 12px;
      padding-inline: 6px;
    }
  }
</style>
