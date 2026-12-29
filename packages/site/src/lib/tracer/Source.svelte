<script lang="ts">
  import { tick } from 'svelte';
  import Icon from '#lib/site/Icon.svelte';
  import SourceText from './SourceText.svelte';
  import type { TracePlayer } from './TracePlayer.svelte.ts';

  const { player }: { readonly player: TracePlayer } = $props();
  let query = $state('');
  let open = $state(false);
  let position = $state(0);
  let field = $state.raw<HTMLInputElement>();

  const matches = $derived.by(() => {
    const search = query.trim().toLowerCase();
    const source = player.loaded;

    if (!open || !search || !source) return [];
    const start = Math.max(1, source.detail.line - 1);

    return source.lines
      .slice(start - 1, source.detail.end)
      .flatMap((line, index) => (line.toLowerCase().includes(search) ? [start + index] : []));
  });

  const index = $derived(matches.length ? position % matches.length : 0);

  const search = async () => {
    open = !open;
    position = 0;

    if (open) {
      await tick();
      field?.focus({ preventScroll: true });
      field?.select();
    }
  };

  const jump = (direction: number) => {
    if (matches.length > 0) position = (index + direction + matches.length) % matches.length;
  };

  const nth = $derived(player.steps.findLastIndex((s) => s.event <= player.event) + 1);
</script>

<section
  class={['source', player.expanded && 'expanded']}
  aria-label="Postgres source code"
>
  <div class="toolbar">
    <div class="file-info">
      <strong title={player.name}>{player.name}</strong>
      <span
        class="file"
        title={player.path}
      >
        {player.file}{#if player.moment}
          {' · ' + (player.exact ? '' : '~') + player.moment.line}
        {/if}
      </span>
    </div>
    <span class="spacer"></span>
    <button
      class="square"
      title="Find in this function"
      aria-label="Find in this function"
      aria-pressed={open}
      onclick={search}
    >
      <Icon
        name="search"
        size={16}
      />
    </button>
    <button
      class="square"
      title="Expand source"
      aria-label={player.expanded ? 'Shrink source' : 'Expand source'}
      onclick={() => player.expand(!player.expanded)}
    >
      <Icon
        name={player.expanded ? 'close' : 'expand'}
        size={16}
      />
    </button>
  </div>
  {#if open}
    <div class="find">
      <input
        bind:this={field}
        type="search"
        aria-label="Find text in this function"
        value={query}
        placeholder="Find in this function…"
        oninput={(e) => {
          query = e.currentTarget.value;
          position = 0;
        }}
        onkeydown={(e) => {
          if (e.key === 'Escape') {
            open = false;
            e.stopPropagation();
          }
          if (e.key === 'Enter') jump(e.shiftKey ? -1 : 1);
        }}
      />
      <span>{matches.length ? index + 1 : 0} / {matches.length}</span>
      <button
        class="square"
        aria-label="Previous match"
        disabled={!matches.length}
        onclick={() => jump(-1)}
      >
        <Icon name="left" />
      </button>
      <button
        class="square"
        aria-label="Next match"
        disabled={!matches.length}
        onclick={() => jump(1)}
      >
        <Icon name="right" />
      </button>
      <button
        class="square"
        aria-label="Close search"
        onclick={() => (open = false)}
      >
        <Icon name="close" />
      </button>
    </div>
  {/if}
  {#if player.failed}
    <div class="message">
      Couldn’t open this file.
      <button
        class="secondary"
        onclick={() => player.retry++}
      >
        Retry
      </button>
    </div>
  {:else if player.loaded}
    {#key player.id}
      <SourceText
        {player}
        source={player.loaded}
        found={matches[index]}
      />
    {/key}
  {:else}
    <div class="message"><span class="spinner"></span>Loading source…</div>
  {/if}
  <div class="steps">
    <button
      class="quiet move"
      title="Previous recorded line in this function (Shift + ←)"
      aria-label="Previous line"
      disabled={player.previousLine === undefined}
      onclick={() => {
        open = false;
        player.seek(player.previousLine);
      }}
    >
      <Icon
        name="left"
        size={16}
      />
      <span>Previous<span class="full">{' '}line</span></span>
    </button>
    <button
      class="quiet move"
      title="Next recorded line in this function (Shift + →)"
      aria-label="Next line"
      disabled={player.nextLine === undefined}
      onclick={() => {
        open = false;
        player.seek(player.nextLine);
      }}
    >
      Next line
      <Icon
        name="right"
        size={16}
      />
    </button>
    <span class="spacer"></span>
    {#if player.missing !== undefined}
      Count only
    {:else}
      <span class={player.expanded ? 'full' : ''}>Step {nth} / {player.steps.length}</span>
    {/if}
  </div>
</section>
{#if player.expanded}
  <button
    class="shade"
    aria-label="Return to the debugger"
    onclick={() => player.expand(false)}
  ></button>
{/if}

<style>
  .file-info {
    display: flex;
    align-items: baseline;
    gap: 4px;
    min-width: 0;
  }
  .source {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    background: #101419;
    min-width: 0;
    overflow: hidden;
  }
  .expanded {
    position: fixed;
    inset: 5vh max(16px, calc((100vw - 1060px) / 2));
    border-radius: 11px;
    border: 1px solid var(--rule);
    z-index: 9;
    box-shadow: 0 12px 60px #0005;
    --code-font: 15px;
    animation: open 0.24s cubic-bezier(0.15, 0.8, 0.25, 1);
  }
  @keyframes open {
    from {
      transform: scale(0.94);
      opacity: 0.5;
    }
    to {
      transform: scale(1);
      opacity: 1;
    }
  }
  .shade {
    position: fixed;
    inset: 0;
    background: #050709c9;
    backdrop-filter: blur(4px);
    z-index: 8;
  }
  .toolbar {
    gap: 4px;
    padding-left: 16px;
    min-height: 36px;
    flex-shrink: 0;
  }
  strong,
  .file {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font: 550 13px var(--mono);
    letter-spacing: -0.25px;
  }
  .file {
    color: var(--soft);
    font-size: 12px;
    margin-left: 7px;
    flex-shrink: 2;
  }
  .message,
  .steps,
  .find {
    display: flex;
    align-items: center;
    color: var(--muted);
    gap: 7px;
    font-size: 12.5px;
  }
  .find {
    padding: 5px 12px;
    border-bottom: 1px solid var(--rule);
    background: var(--panel);
    gap: 2px;
  }
  .find input {
    height: 30px;
    font: 13px var(--mono);
    color: var(--ink);
    background: var(--base);
    flex: 1;
    min-width: 0;
    padding-inline: 9px;
    border-radius: 4px;
  }
  .find span {
    margin: 0 5px;
    flex-shrink: 0;
  }
  .steps {
    min-height: 36px;
    padding: 2px 14px 2px 8px;
    gap: 2px;
    position: relative;
    border-top: 1px solid var(--hair);
    background: var(--surface);
    flex-shrink: 0;
  }
  .steps .quiet {
    gap: 7px;
    font-size: 13px;
    color: var(--ink);
  }
  .steps .move {
    gap: 2px;
    min-height: 36px;
    padding: 3px 7px;
  }
  .steps .move:hover:enabled {
    color: var(--accent);
  }
  .expanded .steps {
    justify-content: center;
  }
  @media (max-width: 420px) {
    .steps {
      padding-inline: 6px;
      justify-content: space-between;
    }
    .steps .move {
      padding-inline: 4px;
    }
    .expanded .steps .spacer {
      display: none;
    }
  }
  @media (max-width: 360px) {
    .steps .quiet {
      font-size: 12px;
    }
  }
  .message {
    flex: 1;
    justify-content: center;
  }
  @media (max-width: 1110px) {
    .full {
      display: none;
    }
    .toolbar {
      padding-inline: 13px 6px;
      gap: 2px;
    }
    strong {
      font-size: 12px;
    }
    .file {
      font-size: 11.5px;
    }
  }
  @media (max-width: 860px), (min-width: 861px) and (max-width: 1150px) {
    .file-info {
      flex-direction: column;
      justify-content: center;
      align-items: flex-start;
      gap: 2px;
      max-width: 100%;
      padding-block: 6px;
    }
    .file-info .file {
      margin-left: 0;
    }
    .file-info strong,
    .file-info .file {
      max-width: 100%;
    }
  }
  @media (max-width: 860px) {
    .source {
      order: 3;
      flex: none;
      height: clamp(320px, 47svh, 490px);
    }
    .source.expanded {
      height: calc(100dvh - 16px);
      inset: 8px;
      --code-font: 13px;
    }
  }
  @media (max-width: 860px), (hover: none) and (pointer: coarse) {
    .find input {
      font-size: 1rem;
    }
  }
</style>
