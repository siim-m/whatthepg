<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import { letter, sides, type Desk } from './Desk.svelte.ts';
  import type { Side } from './Experiments.ts';
  import SqlField from './SqlField.svelte';

  const {
    desk,
    reset,
    single = false,
  }: {
    readonly desk: Desk;
    readonly reset: (empty: boolean) => void;
    readonly single?: boolean;
  } = $props();

  const sheet = $derived(desk.sheet);
  let expanded = $state<Side | 'single'>();

  const canRun = $derived(
    single ? sheet.sql.trim().length > 0 : sheet.text.every((sql) => sql.trim().length > 0)
  );

  const run = () => {
    if (desk.busy || !canRun) return;
    expanded = undefined;
    void desk.execute(!single);
  };

  const setText = (side: Side, next: string) => {
    sheet.text[side] = next;
    sheet.problem = '';
  };

  const toggleExpand = (which: Side | 'single') => {
    expanded = expanded === which ? undefined : which;
  };
</script>

<section
  class={['editor-shell', single && 'is-single']}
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
        value={sheet.sql}
        label="SQL query"
        disabled={desk.busy}
        onchange={(next) => {
          sheet.sql = next;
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
            <strong>{sheet.label(side)}</strong>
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
            value={sheet.text[side]}
            label={'SQL for ' + sheet.label(side)}
            disabled={desk.busy}
            onchange={(next) => setText(side, next)}
            onsubmit={run}
            onescape={() => (expanded = undefined)}
          />
        </div>
      {/each}
    </div>
  {/if}

  <div class="command">
    <button
      class="primary run-btn"
      disabled={desk.busy || !canRun}
      title={(single ? 'Run SQL' : 'Run both queries') + ' (Ctrl or ⌘ + Enter)'}
      onclick={run}
    >
      {#if desk.busy}
        <span class="spinner dark"></span>Running…
      {:else}
        <Icon
          name="play"
          size={13}
        />{single ? 'Run SQL' : 'Run both'}
      {/if}
    </button>

    {#if desk.busy}
      <button
        class="secondary stop"
        onclick={desk.stop}
      >
        <Icon
          name="stop"
          size={13}
        />Stop
      </button>
      <span
        class="message"
        role="status"
      >
        {desk.progress}
      </span>
    {:else if sheet.problem}
      <span
        class="message err"
        role="alert"
      >
        {sheet.problem}
      </span>
    {/if}

    <span class="spacer"></span>

    {#if !single && !sheet.pristine}
      <button
        class="quiet reset"
        disabled={desk.busy}
        title="Restore the original queries"
        onclick={() => reset(desk.empty)}
      >
        <Icon
          name="run"
          size={14}
        />Reset SQL
      </button>
    {/if}
  </div>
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
    min-height: 176px;
    max-height: 230px;
    background: var(--base);
  }
  .is-single .pane {
    flex: 1;
    min-height: 196px;
    max-height: 260px;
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
    min-height: 40px;
    padding: 0 8px 0 14px;
    background: var(--surface);
    border-bottom: 1px solid var(--hair);
    flex: none;
  }
  .pane-head strong {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .command {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 14px;
    min-height: 54px;
    background: var(--surface);
    border-top: 1px solid var(--rule);
    flex: none;
  }
  .run-btn {
    min-width: 112px;
  }
  .spinner.dark {
    width: 13px;
    height: 13px;
    border-color: #08241b44;
    border-right-color: #08241b;
  }
  .stop {
    color: var(--danger);
  }
  .message {
    font-size: 13px;
    color: var(--soft);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  .message.err {
    color: var(--danger);
  }
  .reset {
    font-size: 13px;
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
      min-height: 146px;
      max-height: 196px;
    }
    .is-single .pane {
      min-height: 170px;
      max-height: 220px;
    }
    .pane.enlarged {
      inset: 10px;
      bottom: auto;
      height: calc(100dvh - 20px);
    }
    .command {
      padding: 8px 12px;
      gap: 8px;
      flex-wrap: wrap;
    }
  }
</style>
