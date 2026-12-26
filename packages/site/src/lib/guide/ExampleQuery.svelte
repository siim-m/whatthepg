<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import { count } from '#lib/figures/Format.ts';
  import type { Experiment } from '#lib/limit/Experiment.svelte.ts';

  const { demo, fixing }: { readonly demo: Experiment; readonly fixing: boolean } = $props();
  const decimal = $derived(demo.name === 'lookup');
</script>

<div class="plate">
  <div class="plate-head">
    <strong>{decimal ? 'Find one order' : fixing ? 'Break ties by ID' : 'Two pages'}</strong>
    <span class="spacer"></span>
    <button onclick={() => (demo.panel = 'sample')}>
      <Icon
        name="db"
        size={15}
      />
      Sample shop
      <Icon
        name="right"
        size={14}
      />
    </button>
  </div>
  <div class="statements">
    {#if decimal}
      <code><b>SELECT</b> * <b>FROM</b> orders</code>
      <code class="first">WHERE id = <strong>{demo.validId ? demo.lookupId : '?'}</strong>;</code>
      <code class="second">
        WHERE id = <strong>{demo.validId ? demo.lookupId : '?'}.0</strong>;
      </code>
    {:else}
      <code><b>SELECT</b> id, name, country</code>
      <code><b>FROM</b> users</code>
      <code>
        <b>ORDER BY</b> country{#if fixing}<strong class="second">, id</strong>{/if}
      </code>
      <code class="first">LIMIT 10 OFFSET <strong>0</strong>;</code>
      <code class="second">LIMIT 10 OFFSET <strong>10</strong>;</code>
    {/if}
  </div>
  <div class="plate-foot">
    {#if decimal}
      <label>
        Order ID
        <input
          aria-label="Order ID"
          type="number"
          min="1"
          max={demo.sample.orders}
          bind:value={demo.lookupId}
          inputmode="numeric"
          disabled={demo.busy}
          onkeydown={(e) => {
            if (e.key === 'Enter' && demo.validId) void demo.compare();
          }}
        />
      </label>
      <span class={demo.validId ? '' : 'warn'}>
        {demo.validId
          ? '1–' + count(demo.sample.orders)
          : 'Enter a whole ID from 1 to ' + count(demo.sample.orders)}
      </span>
    {:else}
      <span>
        Each query uses one of the two endings. <code>OFFSET</code> sets how many rows to skip.
      </span>
    {/if}
  </div>
</div>

<style>
  .statements {
    padding: clamp(20px, 2.4vw, 36px) 0;
    color: var(--ink);
    font: 500 clamp(16px, 1.35vw, 21px)/2.05 var(--mono);
    letter-spacing: -0.4px;
  }
  .statements > code {
    display: block;
    padding: 0 clamp(20px, 2.5vw, 36px);
  }
  b {
    color: var(--keyword);
    font-weight: 550;
  }
  .statements code.first,
  .statements code.second {
    background: color-mix(in srgb, currentColor 7%, transparent);
  }
  code.first::before,
  code.second::before {
    display: inline-block;
    width: 1.55em;
  }
  code.first::before {
    content: '−';
  }
  code.second::before {
    content: '+';
  }
  code.first {
    margin-top: 8px;
  }
  strong {
    background: color-mix(in srgb, currentColor 15%, transparent);
    padding: 2px 4px;
    border-radius: 4px;
  }
  label {
    color: var(--ink);
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 15px;
    white-space: nowrap;
    margin-right: 8px;
  }
  input {
    min-height: 40px;
    font: 550 16px var(--mono);
    width: 106px;
    border: 1px solid var(--stroke);
    border-radius: 6px;
    padding: 4px 9px;
    background: var(--bg);
  }
  .warn {
    color: var(--gold);
  }
  @media (max-width: 600px) {
    .statements {
      font-size: clamp(14px, 4vw, 17px);
      padding: 16px 0;
    }
    .statements > code {
      padding-inline: 19px;
    }
    label {
      font-size: 14px;
      gap: 8px;
    }
    input {
      width: 90px;
    }
  }
</style>
