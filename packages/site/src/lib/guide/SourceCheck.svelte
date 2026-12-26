<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import { sides } from '#lib/debugger/Desk.svelte.ts';
  import type { Experiment } from '#lib/limit/Experiment.svelte.ts';

  const { demo }: { readonly demo: Experiment } = $props();
  const first = $derived(demo.details?.[0]);
  const second = $derived(demo.details?.[1]);
</script>

<div class="plate">
  {#if first && second && first.code === second.code}
    <div class="plate-head"><span class="mono">{first.file} · {first.line}</span></div>
    <div class="source"><code>{first.code}</code></div>
    <div class="checks">
      {#each sides as side (side)}
        {const item = $derived(side === 0 ? first : second)}
        <div>
          <strong class={side === 0 ? 'first' : 'second'}>{demo.labels[side]}</strong>
          <code>{item.value}</code>
          <button
            class="text-link"
            onclick={() => demo.inspectStep(side, item.event)}
            aria-label={'Inspect ' + demo.labels[side] + ' at line ' + item.line}
          >
            Inspect
            <Icon
              name="arrow"
              size={15}
            />
          </button>
        </div>
      {/each}
    </div>
    <div class="plate-foot">
      {demo.saved ? 'From two saved runs' : 'Compared in this tab'}<span class="spacer"></span
      ><a href="how-it-works#source">How we know</a>
    </div>
  {:else}
    <div class="empty">
      {#if demo.pendingProof}
        <p role="status">Reading the source…</p>
      {:else}
        <p>{demo.proofError || 'The two runs didn’t reach the same comparison.'}</p>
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
          Inspect the run
        </button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .source {
    padding: 22px 24px;
    color: var(--ink);
    border-left: 3px solid var(--gold);
    background: var(--mark);
    font: 500 clamp(14px, 1.05vw, 16px)/1.65 var(--mono);
    letter-spacing: -0.25px;
    overflow-wrap: anywhere;
  }
  .checks,
  .empty {
    padding: 14px 24px;
  }
  .checks div {
    display: grid;
    align-items: center;
    grid-template-columns: 1fr 2fr auto;
    gap: 12px;
    padding-block: 12px;
    font-size: 15px;
  }
  .checks strong {
    font: 600 16px var(--mono);
  }
  .checks div + div {
    border-top: 1px solid var(--rule);
  }
  .checks button {
    font-size: 14px;
  }
  .empty {
    padding: 32px;
    line-height: 1.5;
  }
  .empty button {
    margin-top: 16px;
  }
  @media (max-width: 600px) {
    .source {
      font-size: 13px;
      padding: 18px 15px;
    }
    .checks {
      padding: 6px 15px;
    }
    .checks div {
      font-size: 13px;
      grid-template-columns: 1fr auto;
      gap: 4px;
    }
    .checks strong {
      font-size: 14px;
    }
    .checks button {
      grid-column: 2;
      grid-row: 1/3;
    }
  }
</style>
