<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    readonly id: string;
    readonly title: string;
    /** What opens the chapter, above its first figure. */
    readonly children: Snippet;
  }

  const { id, title, children }: Props = $props();
</script>

<section
  {id}
  class="scroll-mt-8 pt-28 sm:pt-40"
>
  <div class="column">
    <h2 class="text-[clamp(2.25rem,5vw,3.25rem)] leading-[1.02] font-extrabold tracking-[-0.02em]">
      {title}
    </h2>
  </div>
  {@render children()}
</section>
