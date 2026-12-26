<script lang="ts">
  import type { CostTest } from '#lib/debugger/LimitEvidence.ts';

  const {
    expression,
    operator,
    animate = false,
  }: Pick<CostTest, 'expression' | 'operator'> & {
    readonly animate?: boolean;
  } = $props();

  const tone = (word: string) => {
    if (word.startsWith('path1')) return operator === '<' ? 'date' : 'id';

    if (word.startsWith('path2')) return operator === '<' ? 'id' : 'date';

    if (word === 'fuzz_factor') return 'factor';

    return '';
  };
</script>

<code class={{ animate }}>
  {#each expression.split(/(if|path[12]->(?:startup|total)_cost|fuzz_factor)/gu) as part, i (i)}
    {#if i % 2}<b class={tone(part)}>{part}</b>{:else}{part}{/if}
  {/each}
</code>

<style>
  code {
    min-width: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    letter-spacing: -0.3px;
  }
  b {
    color: var(--keyword);
    font-weight: 630;
  }
  .id,
  .date {
    white-space: nowrap;
    border-radius: 3px;
  }
  .id {
    color: var(--first);
  }
  .date {
    color: var(--second);
  }
  .factor {
    color: var(--gold);
  }
  @media (prefers-reduced-motion: no-preference) {
    .animate .id {
      animation: mark 0.9s 0.58s ease-out both;
    }
    .animate .date {
      animation: mark 0.9s 0.15s ease-out both;
    }
  }
  @keyframes mark {
    0%,
    100% {
      background: transparent;
    }
    32% {
      background: color-mix(in srgb, currentColor 20%, transparent);
    }
  }
</style>
