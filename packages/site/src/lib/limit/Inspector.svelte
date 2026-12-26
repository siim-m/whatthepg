<script lang="ts">
  import { sides } from '#lib/debugger/Desk.svelte.ts';
  import Differences from '#lib/debugger/Differences.svelte';
  import Replay from '#lib/debugger/Replay.svelte';
  import type { Experiment, Inspection } from './Experiment.svelte.ts';
  import Results from './Results.svelte';

  const { demo, inspection }: { readonly demo: Experiment; readonly inspection: Inspection } =
    $props();

  const desk = $derived(inspection.desk);
  const sheet = $derived(desk.sheet);
  const a = $derived(sheet.results[0]);
  const b = $derived(sheet.results[1]);
  const active = $derived(sheet.result);
  const tabs = ['Recording', 'Rows', 'Plan', 'Differences'] as const;

  type Tab = (typeof tabs)[number];

  let tab = $state<Tab>('Recording');

  $effect(() => {
    if (desk.target) tab = 'Recording';
  });
</script>

<section class="inspect-view">
  <div class="desk-heading">
    <h1 tabindex="-1">Query debugger</h1>
    <div class="versions">
      {#each sides as side (side)}
        {#if sheet.results[side]}
          <button
            class={['variant', side === sheet.side && 'picked']}
            aria-pressed={side === sheet.side}
            onclick={() => desk.select(side)}
          >
            {desk.tag(side)}
          </button>
        {/if}
      {/each}
    </div>
    <span class="spacer"></span>
    <span class="origin">{active?.run.isLive ? 'Recorded in this tab' : 'Saved recording'}</span>
  </div>
  {#if active}
    <details class="sql-info">
      <summary>View SQL</summary>
      <pre>{active.sql}</pre>
    </details>
  {/if}
  <div class="depth">
    <div class="toolbar">
      {#each tabs as item (item)}
        {#if item !== 'Differences' || (a && b)}
          <button
            class={['tab', item === tab && 'active']}
            aria-pressed={item === tab}
            onclick={() => (tab = item)}
          >
            {item}
          </button>
        {/if}
      {/each}
    </div>
    {#if tab === 'Differences' && a && b}
      <Differences
        {desk}
        {a}
        {b}
        atlas={inspection.atlas}
      />
    {:else if active}
      {#key active}
        {#if tab === 'Recording'}
          {#if active.run.trace.eventCount}
            <Replay
              {desk}
              atlas={inspection.atlas}
              result={active}
              name={sheet.scenario.key}
              blocked={!!demo.panel}
              explain={() => (demo.panel = 'graph')}
            />
          {:else}
            <p class="none">No steps were recorded for this statement.</p>
          {/if}
        {:else}
          <Results
            result={active}
            plan={tab === 'Plan'}
          />
        {/if}
      {/key}
    {/if}
  </div>
</section>

<style>
  .inspect-view {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    padding: 0 var(--pad) 18px;
    max-width: 1800px;
    width: 100%;
    margin: auto;
  }
  .desk-heading {
    display: flex;
    align-items: center;
    gap: 15px;
    padding: 12px 0 8px;
    flex-shrink: 0;
  }
  h1 {
    font-size: 21px;
    font-weight: 630;
    letter-spacing: -0.5px;
  }
  .origin {
    font-size: 13px;
    color: var(--soft);
  }
  .versions {
    display: flex;
    gap: 4px;
    padding: 3px;
    border-radius: 8px;
    background: var(--surface);
    border: 1px solid var(--rule);
  }
  .variant {
    padding: 6px 12px;
    color: var(--muted);
    border-radius: 5px;
    font: 540 13px var(--mono);
  }
  .variant:hover {
    color: var(--ink);
  }
  .variant.picked {
    background: var(--raised);
    color: var(--ink);
  }
  .depth {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    background: var(--surface);
    border: 1px solid var(--rule);
    border-radius: 10px;
    overflow: clip;
  }
  .toolbar {
    flex-shrink: 0;
  }
  .inspect-view :global(.letter) {
    width: auto;
    min-width: 19px;
    padding: 2px 6px;
    min-height: 20px;
    height: auto;
    white-space: nowrap;
  }
  .inspect-view :global(.value) {
    flex-wrap: wrap;
  }
  .sql-info {
    color: var(--muted);
    margin-bottom: 10px;
    font-size: 13px;
  }
  summary {
    cursor: pointer;
    width: fit-content;
    padding: 3px;
  }
  pre {
    font: 13px/1.5 var(--mono);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    max-height: 120px;
    overflow: auto;
    border-top: 1px solid var(--rule);
    padding: 10px 0;
  }
  .none {
    padding: 32px;
    color: var(--muted);
  }
  @media (max-width: 860px) {
    .inspect-view {
      padding: 0 0 30px;
    }
    .desk-heading {
      gap: 7px;
      padding: 12px var(--outer) 0;
      flex-wrap: wrap;
    }
    .desk-heading h1 {
      font-size: 17px;
    }
    .variant {
      font-size: 12px;
      padding: 6px;
    }
    .sql-info {
      margin: 4px var(--outer);
    }
    .depth {
      border-inline: none;
      border-radius: 0;
    }
    .depth > :global(.tree),
    .depth > :global(.rows),
    .depth > :global(.differences) {
      max-height: 65dvh;
      flex: none;
    }
    .depth .tab {
      font-size: 13px;
      padding: 0 7px;
    }
    .origin {
      width: 100%;
      font-size: 12px;
    }
  }
</style>
