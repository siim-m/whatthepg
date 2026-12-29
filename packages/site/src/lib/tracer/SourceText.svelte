<script lang="ts">
  import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
  import type { TracePlayer } from './TracePlayer.svelte.ts';

  const {
    player,
    source,
    found,
  }: {
    readonly player: TracePlayer;
    readonly source: FunctionSource;
    readonly found: number | undefined;
  } = $props();

  const tokens =
    /(\/\*.*?\*\/|\/\*.*|^\*.*|".*?"|\b(?:if|else|while|return|case|break|switch|for|bool|int|void|const|static|char|double|unsigned|long|goto|continue)\b|\b(?:true|false|NULL|[A-Z_]{3,}|\d+)\b|\b\w+(?=\())/gu;

  const type = (part: string) => {
    if (part.startsWith('*') || part.startsWith('/*')) return 'comment';

    if (
      /^(?:if|else|while|return|case|break|switch|for|bool|int|void|const|static|char|double|unsigned|long|goto|continue)$/u.test(
        part
      )
    )
      return 'keyword';

    if (/^([A-Z_0-9]|true|false|")/u.test(part)) return 'constant';

    return 'fn';
  };

  const lines = $derived.by(() => {
    const from = Math.max(1, source.detail.line - 1);
    const raw = source.lines.slice(from - 1, source.detail.end);

    return raw.map((line, i) => {
      const text = line.replaceAll('\t', '    ').trimEnd();

      return {
        at: from + i,
        indent: Math.min(16, text.length - text.trimStart().length),
        parts: text.trim().split(tokens),
      };
    });
  });

  const targets = $derived.by(() => {
    const map = new Map<number, number>();

    for (const step of player.steps) {
      if (!map.has(step.line)) map.set(step.line, step.event);
    }

    return map;
  });

  const line = $derived(player.moment?.line);
  let region = $state.raw<HTMLDivElement>();
  let height = $state(0);
  let previous: number | undefined;

  $effect(() => {
    const at = found ?? line;
    const top = region?.querySelector('[data-line="' + at + '"]');

    if (!region || !(top instanceof HTMLElement) || !height) return;
    const next = top.offsetTop - height * 0.4 + top.offsetHeight * 0.35;

    const inside =
      top.offsetTop - region.scrollTop > height * 0.15 &&
      top.offsetTop + top.offsetHeight - region.scrollTop < height * 0.78;

    if (!inside || previous === undefined || found !== undefined) {
      const smooth =
        previous !== undefined &&
        Math.abs(next - region.scrollTop) < height * 1.6 &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches;

      region.scrollTo({ top: next, behavior: smooth ? 'smooth' : 'instant' });
    }

    previous = at;
  });
</script>

<div
  class="viewport"
  bind:this={region}
  bind:clientHeight={height}
>
  {#each lines as row (row.at)}
    {const note = $derived(player.moment?.values.get(row.at))}
    {const target = $derived(targets.get(row.at))}
    <div
      class={['line', line === row.at && 'current', found === row.at && 'found']}
      data-line={row.at}
    >
      {#if target !== undefined}
        <button
          class="number reached"
          tabindex="-1"
          title={'Go to the first recorded step on line ' + row.at}
          onclick={() => player.seek(target)}
        >
          {row.at}
        </button>
      {:else}
        <span class="number">{row.at}</span>
      {/if}
      <code style:--depth={row.indent}>
        {#each row.parts as part, i (i)}
          {#if i % 2}<span class={type(part)}>{part}</span>{:else}{part}{/if}
        {/each}{#if note}<span class="note">{note}</span>{/if}
      </code>
    </div>
  {/each}
</div>

<style>
  .viewport {
    flex: 1;
    min-height: 0;
    min-width: 0;
    overflow: auto;
    position: relative;
    padding: 11px 0 16px;
    overscroll-behavior: contain;
    color: var(--plain);
    font: 440 var(--code-font)/var(--code-spacing) var(--mono);
    letter-spacing: -0.24px;
    font-variant-ligatures: none;
    transform-origin: 42% 42%;
    animation: arrive 0.31s cubic-bezier(0.15, 0.7, 0.25, 1);
  }
  @keyframes arrive {
    from {
      opacity: 0.42;
      transform: scale(0.977) translateY(3px);
    }
    to {
      opacity: 1;
      transform: scale(1) translateY(0);
    }
  }
  .line {
    display: flex;
    align-items: baseline;
    min-height: 1lh;
    padding: 0 12px 0 9px;
    border-left: 3px solid transparent;
    transition: background 0.16s;
  }
  .number {
    user-select: none;
    flex: none;
    width: 5ch;
    text-align: right;
    font-size: 0.88em;
    color: var(--number);
    margin-right: 2ch;
  }
  .number.reached {
    color: #a7bac8;
  }
  .number.reached:hover {
    color: var(--accent);
    text-decoration: underline;
  }
  .current {
    background: var(--mark);
    border-color: var(--edge);
  }
  .current .number {
    color: var(--gold);
    font-weight: 650;
  }
  .found {
    background: #75c5fa26;
    box-shadow: inset 0 0 0 1px #75c5fa85;
  }
  .line code {
    font: inherit;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    min-width: 0;
    padding-left: calc(1.3ch + var(--depth) * 0.63ch);
    text-indent: -1.3ch;
  }
  .comment {
    color: var(--comment);
  }
  .keyword {
    color: var(--keyword);
  }
  .constant {
    color: var(--constant);
  }
  .fn {
    color: var(--func);
  }
  .note {
    display: inline-block;
    background: var(--value-bg);
    color: var(--value-text);
    padding: 1px 5px 0;
    text-indent: 0;
    margin-left: 1ch;
    line-height: 1.41;
    border-radius: 4px;
    font-weight: 600;
    white-space: normal;
    max-width: 100%;
  }
  @media (max-width: 1110px) {
    .number {
      margin-right: 1.4ch;
    }
    .line {
      padding: 0 7px 0 3px;
    }
    .line code {
      padding-left: calc(1.3ch + var(--depth) * 0.4ch);
    }
  }
</style>
