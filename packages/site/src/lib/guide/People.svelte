<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import { sides } from '#lib/debugger/Desk.svelte.ts';
  import type { Experiment } from '#lib/limit/Experiment.svelte.ts';
  import type { pageFacts } from './Examples.ts';

  const {
    demo,
    facts,
    stable,
  }: {
    readonly demo: Experiment;
    readonly facts: ReturnType<typeof pageFacts>;
    readonly stable: boolean;
  } = $props();

  let selected = $state<string>();
  const row = $derived(facts.lists.flat().find((r) => r[0] === selected));
</script>

<div class="plate">
  <div class="plate-head">
    <strong>{stable ? 'Country, then ID' : 'Country only'}</strong>
    <span class="spacer"></span>
    <button onclick={() => (demo.panel = 'query')}>
      <Icon
        name="code"
        size={16}
      />View SQL
    </button>
  </div>
  <div class="lists">
    {#each sides as side (side)}
      <div>
        <h3>Page {side + 1} <span>Customer IDs</span></h3>
        <div class="rows">
          {#each facts.lists[side] as customer, index (index)}
            {const id = $derived(customer[0] ?? '')}
            {const duplicate = $derived(facts.repeated.has(id))}
            <button
              aria-pressed={selected === id}
              class={[duplicate && 'repeat', selected === id && 'selected']}
              title={customer[1] ?? ''}
              aria-label={
                'Customer ' + id + ' on page ' + (side + 1) + (duplicate ? ', on both pages' : '')
              }
              onclick={() => (selected = selected === id ? undefined : id)}
            >
              {id}
            </button>
          {/each}
        </div>
      </div>
    {/each}
    <p aria-live="polite">
      {#if row}
        <strong>#{row[0]}</strong> {row[1]} · {row[2]}{facts.repeated.has(selected ?? '')
          ? ' · Both pages'
          : ''}
      {:else if facts.repeated.size}
        Pick an <strong class="first">underlined ID</strong> to see both copies.
      {:else}
        Pick an ID to see who it is.
      {/if}
    </p>
  </div>
  <div class="plate-foot">
    <span>{!stable && demo.saved ? 'Saved results' : 'Run in this tab'}</span><span
      class="spacer"
    ></span>
    {#if stable}
      <button onclick={demo.inspectChallenge}>
        Watch the code
        <Icon
          name="arrow"
          size={15}
        />
      </button>
    {:else}
      <button
        disabled={demo.busy}
        onclick={() => demo.compare()}
      >
        <Icon
          name="run"
          size={15}
        />{demo.saved ? 'Run here' : 'Run again'}
      </button>
    {/if}
  </div>
</div>

<style>
  .lists {
    padding: clamp(20px, 2.1vw, 32px);
    display: grid;
    gap: 22px;
  }
  .rows {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 7px;
  }
  h3 {
    display: flex;
    align-items: baseline;
    gap: 10px;
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.25px;
    margin-bottom: 10px;
  }
  h3 span {
    font-weight: 430;
    color: var(--soft);
    font-size: 14px;
  }
  .rows button {
    font: 560 clamp(14px, 1.2vw, 18px) var(--mono);
    border-radius: 5px;
    border: 1px solid var(--rule);
    min-height: 39px;
    background: var(--panel);
    color: var(--body-text);
  }
  .rows .repeat {
    background: #ffc38d14;
    color: var(--first);
    border-color: #ffc38d38;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .rows button:hover,
  .rows .selected {
    border-color: var(--second);
    color: var(--ink);
  }
  .rows button.selected {
    box-shadow: 0 0 0 1px var(--second);
    color: var(--second);
    background: #7ae4be18;
  }
  .lists p {
    color: var(--body-text);
    font-size: 15px;
    line-height: 1.45;
    min-height: 1.45em;
  }
  .lists strong {
    font-weight: 600;
  }
  .plate-foot button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 29px;
  }
  @media (max-width: 600px) {
    .lists {
      padding: 14px 15px;
      gap: 12px;
    }
    h3 {
      font-size: 15px;
      margin-bottom: 6px;
    }
    h3 span,
    .lists p {
      font-size: 13px;
    }
    .rows {
      gap: 5px;
    }
    .rows button {
      font-size: 13px;
      min-height: 35px;
    }
  }
  @media (max-width: 600px) and (max-height: 740px) {
    .lists {
      padding: 11px 12px;
      gap: 9px;
    }
    h3 {
      margin-bottom: 4px;
    }
  }
</style>
