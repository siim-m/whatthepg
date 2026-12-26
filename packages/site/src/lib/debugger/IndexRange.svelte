<script lang="ts">
  import type { Position } from '#lib/debugger/IndexSearch.ts';

  const { first, current }: { readonly first: Position; readonly current: Position } = $props();
  const width = $derived(first.high - first.low);
</script>

<div
  class="range"
  role="img"
  aria-label={
    'Search positions ' +
    current.low +
    ' through ' +
    (current.high - 1) +
    ', checking ' +
    current.mid
  }
>
  <div
    style:left={(100 * (current.low - first.low)) / width + '%'}
    style:width={(100 * (current.high - current.low)) / width + '%'}
  ></div>
  <i style:left={(100 * (current.mid - first.low + 0.5)) / width + '%'}></i>
</div>

<style>
  .range {
    height: 14px;
    position: relative;
    margin: 15px 0;
    background: var(--remaining-bg, #3e464c);
    border-radius: 1px;
  }
  .range div {
    height: 100%;
    position: absolute;
    background: var(--accent);
  }
  .range i {
    position: absolute;
    background: var(--cursor, #fff);
    width: 3px;
    box-shadow: 0 0 0 1px var(--cursor-rim, #0e1114);
    top: -5px;
    bottom: -5px;
    transform: translateX(-1px);
  }
  @media (prefers-reduced-motion: no-preference) {
    .range div,
    .range i {
      transition:
        left 0.28s,
        width 0.28s;
    }
  }
  @media (width < 800px) {
    .range {
      margin: 12px 0;
      height: 10px;
    }
  }
</style>
