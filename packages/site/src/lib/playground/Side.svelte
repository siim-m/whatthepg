<!-- @component What belongs to one of the two queries, under its letter and colour. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  const { side, children }: { readonly side: 'A' | 'B'; readonly children: Snippet } = $props();
</script>

<section class={['min-w-0 border-t-8 pt-2.5', side === 'A' ? 'border-blue' : 'border-orange']}>
  <h3
    class={['mb-1 text-[1.375rem] font-extrabold', side === 'A' ? 'text-blue' : 'text-orange-deep']}
  >
    {side}
  </h3>
  {@render children()}
</section>
