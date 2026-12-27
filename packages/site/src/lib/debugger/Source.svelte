<script lang="ts">
  import { tick } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import type { Reel } from './Reel.svelte.ts';
  import SourceText from './SourceText.svelte';

  const { reel }: { readonly reel: Reel } = $props();
  let query = $state('');
  let open = $state(false);
  let position = $state(0);
  let field = $state.raw<HTMLInputElement>();
  const playing = $derived(reel.playing === 'lines');

  const matches = $derived.by(() => {
    const search = query.trim().toLowerCase();
    const source = reel.loaded;

    if (!open || !search || !source) return [];
    const start = Math.max(1, source.detail.line - 1);

    return source.lines
      .slice(start - 1, source.detail.end)
      .flatMap((line, index) => (line.toLowerCase().includes(search) ? [start + index] : []));
  });

  const index = $derived(matches.length ? position % matches.length : 0);

  const search = async () => {
    open = !open;
    reel.playing = undefined;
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

  const toggle = () => {
    open = false;
    reel.toggle('lines');
  };

  const nth = $derived(reel.steps.findLastIndex((s) => s.event <= reel.event) + 1);
  const reaching = $derived(reel.steps.length > 1);
</script>

<section
  class={['source', reel.expanded && 'expanded']}
  aria-label="Postgres source code"
>
  <div class="toolbar">
    <div class="file-info">
      <strong title={reel.name}>{reel.name}</strong>
      <span
        class="file"
        title={reel.path}
      >
        {reel.file}{#if reel.moment}{' · ' + (reel.exact ? '' : '~') + reel.moment.line}{/if}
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
      aria-label={reel.expanded ? 'Shrink source' : 'Expand source'}
      onclick={() => reel.expand(!reel.expanded)}
    >
      <Icon
        name={reel.expanded ? 'close' : 'expand'}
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
  {#if reel.failed}
    <div class="message">
      Couldn’t open this file.
      <button
        class="secondary"
        onclick={() => reel.retry++}
      >
        Retry
      </button>
    </div>
  {:else if reel.loaded}
    {#key reel.id}
      <SourceText
        {reel}
        source={reel.loaded}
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
      disabled={reel.previousLine === undefined}
      onclick={() => {
        open = false;
        reel.seek(reel.previousLine);
      }}
    >
      <Icon
        name="left"
        size={16}
      />
      <span>Previous<span class="full">{' '}line</span></span>
    </button>
    {#if reel.expanded}
      <button
        class="quiet lines"
        title="Follow the recorded lines in this function"
        disabled={!reaching}
        onclick={toggle}
      >
        <Icon
          name={playing ? 'pause' : 'play'}
          size={13}
        />
        {playing ? 'Pause' : 'Play function'}
      </button>
    {/if}
    <button
      class="quiet move"
      title="Next recorded line in this function (Shift + →)"
      aria-label="Next line"
      disabled={reel.nextLine === undefined}
      onclick={() => {
        open = false;
        reel.seek(reel.nextLine);
      }}
    >
      Next line
      <Icon
        name="right"
        size={16}
      />
    </button>
    <span class="spacer"></span>
    {#if reel.missing !== undefined}
      Count only
    {:else}
      <span class={reel.expanded ? 'full' : ''}>
        Step {nth} / {reel.steps.length} <span class="full">in this call</span>
      </span>
    {/if}
    {#if playing}
      {#key reel.event + '-' + reel.speed}
        <div
          class="progress"
          style:--delay={reel.delay + 'ms'}
        ></div>
      {/key}
    {/if}
  </div>
</section>
{#if reel.expanded}
  <button
    class="shade"
    aria-label="Return to the debugger"
    onclick={() => reel.expand(false)}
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
    padding-left: 17px;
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
    min-height: 42px;
    padding: 3px 15px 3px 8px;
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
  .steps .lines {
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
    .steps .lines {
      padding-inline: 5px;
      gap: 4px;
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
  .progress {
    position: absolute;
    inset: -1px 0 auto;
    height: 2px;
    background: var(--gold);
    transform-origin: left center;
    animation: pass var(--delay) linear forwards;
  }
  @keyframes pass {
    from {
      transform: scaleX(0);
    }
    to {
      transform: scaleX(1);
    }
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
    .find input {
      font-size: 16px;
    }
  }
</style>
