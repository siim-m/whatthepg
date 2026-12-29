<script lang="ts">
  import Icon from '#lib/site/Icon.svelte';
  import type { Side } from './Experiments.ts';
  import SqlField from './SqlField.svelte';
  import { letter, sides, type Tracer } from './Tracer.svelte.ts';

  const {
    tracer,
    single = false,
  }: {
    readonly tracer: Tracer;
    readonly single?: boolean;
  } = $props();

  const workspace = $derived(tracer.workspace);
  let expanded = $state<Side | 'single'>();

  const canRun = $derived(
    single ? workspace.sql.trim().length > 0 : workspace.text.every((sql) => sql.trim().length > 0)
  );

  const visibleRows = $derived.by(() => {
    const count = single
      ? workspace.sql.split('\n').length
      : Math.max(workspace.text[0].split('\n').length, workspace.text[1].split('\n').length);

    return single ? Math.max(6, Math.min(10, count)) : Math.max(3, Math.min(9, count));
  });

  const run = () => {
    if (tracer.busy || !canRun) return;
    expanded = undefined;
    void tracer.execute(!single);
  };

  const setText = (side: Side, next: string) => {
    workspace.text[side] = next;
    workspace.problem = '';
  };

  const toggleExpand = (which: Side | 'single') => {
    expanded = expanded === which ? undefined : which;
  };
</script>

<section
  class={['editor-shell', single && 'is-single']}
  style:--rows={visibleRows}
  aria-label={single ? 'SQL editor' : 'SQL queries to compare'}
>
  {#if single}
    <div class={['pane', expanded === 'single' && 'enlarged']}>
      <div class="pane-head">
        <strong>Query</strong>
        <span class="spacer"></span>
        <button
          class="square"
          title={expanded === 'single' ? 'Shrink editor' : 'Expand editor'}
          aria-label={expanded === 'single' ? 'Shrink editor' : 'Expand editor'}
          aria-pressed={expanded === 'single'}
          onclick={() => toggleExpand('single')}
        >
          <Icon
            name={expanded === 'single' ? 'close' : 'expand'}
            size={15}
          />
        </button>
      </div>
      <SqlField
        value={workspace.sql}
        label="SQL query"
        disabled={tracer.busy}
        onchange={(next) => {
          workspace.sql = next;
        }}
        onsubmit={run}
        onescape={() => (expanded = undefined)}
      />
    </div>
  {:else}
    <div class="pair-grid">
      {#each sides as side (side)}
        <div class={['pane', expanded === side && 'enlarged']}>
          <div class="pane-head">
            <span class={['letter', side === 1 && 'b']}>{letter(side)}</span>
            <strong>{workspace.label(side)}</strong>
            <span class="spacer"></span>
            <button
              class="square"
              title={expanded === side ? 'Shrink editor' : 'Expand editor'}
              aria-label={expanded === side ? 'Shrink editor' : 'Expand editor'}
              aria-pressed={expanded === side}
              onclick={() => toggleExpand(side)}
            >
              <Icon
                name={expanded === side ? 'close' : 'expand'}
                size={15}
              />
            </button>
          </div>
          <SqlField
            value={workspace.text[side]}
            label={'SQL for ' + workspace.label(side)}
            disabled={tracer.busy}
            onchange={(next) => setText(side, next)}
            onsubmit={run}
            onescape={() => (expanded = undefined)}
          />
        </div>
      {/each}
    </div>
  {/if}

  {#if workspace.problem && !tracer.busy}
    <div
      class="problem"
      role="alert"
    >
      {workspace.problem}
    </div>
  {/if}
</section>

{#if expanded !== undefined}
  <button
    class="shade"
    aria-label="Close expanded editor"
    onclick={() => (expanded = undefined)}
  ></button>
{/if}

<style>
  .editor-shell {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    background: var(--base);
  }
  .pair-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    min-height: 0;
  }
  .pane {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    max-height: 245px;
    background: var(--base);
  }
  .is-single .pane {
    flex: 1;
    max-height: 270px;
  }
  .pair-grid .pane + .pane {
    border-left: 1px solid var(--rule);
  }
  .pane.enlarged {
    position: fixed;
    inset: 8vh max(16px, calc((100vw - 920px) / 2));
    max-height: none;
    border-radius: 12px;
    border: 1px solid var(--rule);
    overflow: hidden;
    z-index: 9;
    box-shadow: 0 12px 60px #0006;
  }
  .pane-head {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 34px;
    padding: 0 6px 0 12px;
    background: var(--surface);
    border-bottom: 1px solid var(--hair);
    flex: none;
  }
  .pane-head strong {
    font-size: 13px;
    font-weight: 600;
    color: var(--ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .problem {
    padding: 8px 14px;
    font-size: 13px;
    color: var(--danger);
    background: var(--surface);
    border-top: 1px solid var(--rule);
    flex: none;
  }
  .shade {
    position: fixed;
    inset: 0;
    background: #050709c9;
    backdrop-filter: blur(4px);
    z-index: 8;
  }
  @media (max-width: 860px) {
    .pair-grid {
      grid-template-columns: minmax(0, 1fr);
    }
    .pair-grid .pane + .pane {
      border-left: none;
      border-top: 1px solid var(--rule);
    }
    .pane {
      max-height: 205px;
    }
    .is-single .pane {
      max-height: 230px;
    }
    .pane.enlarged {
      inset: 10px;
      bottom: auto;
      height: calc(100dvh - 20px);
    }
  }
</style>
