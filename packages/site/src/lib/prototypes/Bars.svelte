<!-- @component Two measured numbers as bars that grow at the pace of what they stand for. -->
<script lang="ts">
  import type { Readings } from './Stories.ts';

  const { readings }: { readonly readings: Readings } = $props();

  const seconds = 1.4;
  const most = $derived(Math.max(...readings.map(({ value }) => value)));
</script>

<dl class="grid gap-4">
  {#each readings as { label, value, text }, index (label)}
    {const share = $derived(value / most)}
    <div>
      <div class="tabular flex flex-wrap items-baseline justify-between gap-x-4">
        <dt class="font-bold">{label}</dt>
        <dd>{text}</dd>
      </div>
      <div class="bg-ground mt-1.5 h-9 overflow-hidden rounded-[0.1875rem]">
        <div
          class={['bar h-full', index === 0 ? 'bg-blue' : 'bg-orange']}
          style:width="max(0.375rem, {share * 100}%)"
          style:animation-duration="{Math.max(0.05, share * seconds)}s"
        ></div>
      </div>
    </div>
  {/each}
</dl>

<style>
  .bar {
    animation: grow linear;
    transform-origin: left;
  }

  @keyframes grow {
    from {
      transform: scaleX(0);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .bar {
      animation: none;
    }
  }
</style>
