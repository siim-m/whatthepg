<!-- @component Two runs as roads: one road while they do the same, two where they don’t. -->
<script lang="ts">
  import type * as Fork from '@wyq/trace/Fork';

  interface Props {
    readonly forks: ReadonlyArray<Fork.Fork>;
    readonly events: readonly [a: number, b: number];
    readonly selected: number;
    readonly onSelect: (index: number) => void;
  }

  const { forks, events, selected, onSelect }: Props = $props();

  let width = $state(0);

  const height = 132;
  const middle = 66;
  const minStretch = 6;
  const minLoop = 26;

  const squeeze = (length: number): number => Math.log2(1 + Math.max(0, length));

  const pieces = $derived.by(() => {
    let at = 0;

    const lengths = forks.map((fork) => {
      const shared = minStretch + 2 * squeeze(fork.events[0] - at);

      at = Math.max(at, fork.events[0] + fork.detour[0]);

      return { shared, loop: minLoop + 5 * squeeze(Math.max(...fork.detour)) };
    });

    const tail = minStretch + 2 * squeeze(events[0] - at);
    const total = lengths.reduce((sum, { shared, loop }) => sum + shared + loop, tail);
    const scale = (width - 8) / total;
    let x = 4;

    return forks.map((fork, index) => {
      const { shared = 0, loop = 0 } = lengths[index] ?? {};
      const from = x + shared * scale;
      const to = from + loop * scale;

      x = to;

      return { fork, index, from, to };
    });
  });

  const roadOf = (from: number, to: number, detour: number): string => {
    const lift = detour === 0 ? 0 : Math.min(48, 10 + 3.2 * squeeze(Math.abs(detour)));
    const y = middle - Math.sign(detour) * lift;
    const bend = Math.min(18, (to - from) * 0.35);

    return `M${from} ${middle} C${from + bend} ${middle} ${from + bend * 0.4} ${y} ${from + bend * 1.4} ${y} H${to - bend * 1.4} C${to - bend * 0.4} ${y} ${to - bend} ${middle} ${to} ${middle}`;
  };
</script>

<div bind:clientWidth={width}>
  {#if width > 0}
    <svg
      {width}
      {height}
      class="block"
      role="group"
      aria-label="Where the two runs part"
    >
      {#each pieces as { fork, index, from, to } (index)}
        <line
          x1={index === 0 ? 0 : (pieces[index - 1]?.to ?? 0)}
          x2={from}
          y1={middle}
          y2={middle}
          class="stroke-ink"
          stroke-width="9"
        />
        <path
          d={roadOf(from, to, fork.detour[0])}
          class="stroke-blue"
          fill="none"
          stroke-width="7"
        />
        <path
          d={roadOf(from, to, -fork.detour[1])}
          class="stroke-orange"
          fill="none"
          stroke-width="7"
        />
      {/each}
      <line
        x1={pieces.at(-1)?.to ?? 0}
        x2={width}
        y1={middle}
        y2={middle}
        class="stroke-ink"
        stroke-width="9"
      />
      {#each pieces as { index, from } (index)}
        <circle
          cx={from}
          cy={middle}
          r={index === selected ? 11 : 6}
          class={['fill-paper stroke-ink', index !== selected && 'opacity-90']}
          stroke-width="4"
        />
      {/each}
      {#each pieces as { fork, index, from, to } (index)}
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <rect
          x={from - 8}
          y="0"
          width={to - from}
          {height}
          fill="transparent"
          class="cursor-pointer"
          data-fork={fork.functionIndex}
          onclick={() => onSelect(index)}
        />
      {/each}
    </svg>
  {/if}
</div>
