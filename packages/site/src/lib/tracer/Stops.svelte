<script lang="ts">
  import { tick } from 'svelte';
  import { count } from '#lib/site/Format.ts';
  import Icon from '#lib/site/Icon.svelte';
  import type { TracePlayer } from './TracePlayer.svelte.ts';

  const { player }: { readonly player: TracePlayer } = $props();

  let filter = $state('');
  let most = $state(false);
  let y = $state(0);
  let height = $state(250);
  let active = $state(0);
  let region = $state.raw<HTMLElement>();
  let field = $state.raw<HTMLInputElement>();
  const row = 35;

  const matches = $derived.by(() => {
    const query = filter.trim().toLowerCase();
    const found = player.directory.list.filter((entry) => !query || entry.key.includes(query));

    return most ? found.toSorted((a, b) => b.count - a.count) : found;
  });

  const first = $derived(Math.max(0, Math.floor(y / row) - 6));
  const rendered = $derived(matches.slice(first, first + Math.ceil(height / row) + 12));

  const reset = () => {
    y = 0;
    active = 0;

    if (region) region.scrollTop = 0;
  };

  const search = async () => {
    player.list = 'functions';
    reset();
    await tick();

    if (window.innerWidth > 860) field?.focus({ preventScroll: true });
  };

  const keydown = (e: KeyboardEvent) => {
    if (!matches.length) return;

    if (e.key === 'ArrowDown') active = Math.min(matches.length - 1, active + 1);
    else if (e.key === 'ArrowUp') active = Math.max(0, active - 1);
    else if (e.key === 'Enter') {
      const chosen = matches[active];

      if (chosen) player.visit(chosen);
    } else return;
    e.preventDefault();

    if (!region) return;

    if (active * row < region.scrollTop) region.scrollTop = active * row;

    if ((active + 1) * row > region.scrollTop + height)
      region.scrollTop = (active + 1) * row - height;
  };

  const follow = (list: HTMLElement) => {
    $effect(() => {
      const i = player.number;
      const item = list.children.item(i);

      if (!(item instanceof HTMLElement)) return;
      const top = item.offsetTop;
      const left = item.offsetLeft;
      const h = list.clientHeight;

      if (top < list.scrollTop || top + item.offsetHeight > list.scrollTop + h)
        list.scrollTop = top - h / 2 + item.offsetHeight / 2;

      if (list.scrollWidth > list.clientWidth)
        list.scrollLeft = left - list.clientWidth / 2 + item.offsetWidth / 2;
    });
  };
</script>

<aside aria-label="Browse this recording">
  <div class="toolbar">
    <button
      class={['tab', player.list === 'highlights' && 'active']}
      aria-pressed={player.list === 'highlights'}
      onclick={() => (player.list = 'highlights')}
    >
      Highlights
    </button>
    <button
      class={['tab', player.list === 'functions' && 'active']}
      aria-pressed={player.list === 'functions'}
      onclick={search}
    >
      Functions <span class="total">{count(player.directory.list.length)}</span>
    </button>
  </div>
  {#if player.list === 'highlights'}
    <div
      class="stops"
      {@attach follow}
    >
      {#each player.stops as stop, i (stop.event)}
        {const current = $derived(player.stop?.event === stop.event)}
        <button
          class={['stop', current && 'current']}
          aria-pressed={current}
          onclick={() => player.seek(stop.event)}
        >
          <span class="idx">{String(i + 1).padStart(2, '0')}</span>
          <span class="label">{stop.label}</span>
          {#if current}
            <Icon
              name="right"
              size={16}
            />
          {/if}
        </button>
      {/each}
    </div>
  {:else}
    <div class="lookup">
      <label>
        <Icon
          name="search"
          size={15}
        />
        <input
          bind:this={field}
          type="search"
          aria-label="Search functions or files"
          placeholder="Function or file…"
          value={filter}
          oninput={(e) => {
            filter = e.currentTarget.value;
            reset();
          }}
          onkeydown={keydown}
        />
      </label>
      <div class="list-head">
        <span>{count(matches.length)} {matches.length === 1 ? 'match' : 'matches'}</span>
        <button
          aria-pressed={most}
          title="Toggle between number of calls and first appearance"
          onclick={() => {
            most = !most;
            reset();
          }}
        >
          {most ? 'Most calls ↓' : 'In order ↕'}
        </button>
      </div>
    </div>
    <div
      class="results"
      role="list"
      aria-label="Matching functions"
      bind:this={region}
      bind:clientHeight={height}
      onscroll={(e) => (y = e.currentTarget.scrollTop)}
    >
      <div
        style:height={matches.length * row + 'px'}
        style:position="relative"
      >
        {#each rendered as item, i (item.id)}
          {const index = $derived(i + first)}
          <div
            role="listitem"
            aria-posinset={index + 1}
            aria-setsize={matches.length}
            class="slot"
            style:height={row + 'px'}
            style:top={index * row + 'px'}
          >
            <button
              title={item.name + ' · ' + item.file + ' · ' + count(item.count) + ' calls'}
              class={[
                'item',
                item.id === player.entry?.id && 'match',
                index === active && 'selected',
              ]}
              onclick={() => {
                active = index;
                player.visit(item);
              }}
            >
              <span>{item.name}</span>
              <small>{count(item.count)}</small>
            </button>
          </div>
        {/each}
      </div>
      {#if matches.length === 0}<p>No matching calls in this run.</p>{/if}
    </div>
  {/if}
</aside>

<style>
  aside {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    border-right: 1px solid var(--rule);
    background: #14181e;
  }
  .toolbar {
    padding-inline: 7px;
    gap: 0;
    flex-shrink: 0;
  }
  .toolbar .tab {
    flex: 1;
    padding-inline: 4px;
    gap: 6px;
  }
  .total {
    font: 500 11px var(--mono);
    letter-spacing: -0.3px;
    color: var(--soft);
  }
  .stops {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
    padding: 8px;
    overflow: auto;
    position: relative;
    overscroll-behavior: contain;
  }
  .stop {
    display: flex;
    justify-content: flex-start;
    align-items: center;
    gap: 11px;
    min-height: clamp(39px, 4.7vh, 53px);
    border-radius: 5px;
    padding: 2px 9px 0;
    color: var(--muted);
    font-weight: 490;
    line-height: 1.13;
    font-size: clamp(13.5px, 1vw, 15px);
    text-align: left;
  }
  .idx {
    font: 500 12px var(--mono);
    color: var(--soft);
  }
  .label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .stop:hover,
  .item:hover {
    background: var(--raised);
    color: var(--ink);
  }
  .current,
  .current:hover {
    background: #ffcf7714;
    color: var(--gold);
    font-weight: 620;
  }
  .current .idx {
    color: inherit;
  }
  .lookup {
    padding: 10px 11px 5px;
  }
  label,
  .list-head,
  .item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  label {
    background: var(--base);
    color: var(--soft);
    border: 1px solid var(--rule);
    padding: 0 9px;
    border-radius: 6px;
  }
  input {
    font-size: 13px;
    width: 100%;
    height: 31px;
    color: var(--ink);
  }
  label:focus-within {
    border-color: var(--accent);
  }
  .lookup input:focus-visible {
    outline: none;
  }
  .list-head {
    color: var(--soft);
    font-size: 12px;
    padding: 8px 3px 1px;
  }
  .list-head button:hover {
    color: var(--accent);
  }
  .results {
    overflow: auto;
    flex: 1;
    min-height: 0;
    overscroll-behavior: contain;
  }
  .results p {
    font-size: 13px;
    padding: 13px;
    color: var(--muted);
  }
  .slot {
    position: absolute;
    inset: auto 0;
  }
  .item {
    width: 100%;
    height: 100%;
    padding: 0 14px;
    font: 460 12px var(--mono);
    letter-spacing: -0.25px;
    color: var(--muted);
    border-top: 1px solid #ffffff08;
  }
  .item span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .item small {
    font-size: 11.5px;
    color: var(--soft);
  }
  .match {
    background: #ffe5a511;
    color: var(--gold);
  }
  .lookup:focus-within + .results .selected {
    box-shadow: inset 2px 0 0 var(--accent);
  }
  @media (min-width: 861px) and (max-width: 1060px) {
    .stop {
      font-size: 13px;
      gap: 7px;
      padding-inline: 7px;
    }
    .toolbar .tab {
      font-size: 12.5px;
    }
  }
  @media (max-width: 860px) {
    aside {
      border-right: none;
      border-bottom: 1px solid var(--rule);
    }
    .stops {
      flex-direction: row;
      padding: 6px 10px;
      gap: 2px;
      scrollbar-width: none;
      scroll-behavior: auto;
    }
    .stop {
      padding: 0 10px;
      gap: 7px;
      min-height: 35px;
      flex-shrink: 0;
    }
    .results {
      flex: none;
      height: 205px;
    }
  }
  @media (max-width: 860px), (hover: none) and (pointer: coarse) {
    input {
      font-size: 1rem;
      height: 36px;
    }
  }
</style>
