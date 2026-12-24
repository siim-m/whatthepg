<!-- @component Holds the place of some lines of code until the reader scrolls near them. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    readonly lines: number;
    /** Whether to build the lines at once, wherever they are. */
    readonly isWanted: boolean;
    readonly children: Snippet;
  }

  const { lines, isWanted, children }: Props = $props();

  let isNear = $state(false);

  const scrollerOf = (element: HTMLElement): HTMLElement | null => {
    for (let at = element.parentElement; at !== null; at = at.parentElement) {
      if (['auto', 'scroll'].includes(getComputedStyle(at).overflowY)) return at;
    }

    return null;
  };

  const watch = (element: HTMLElement) => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) {
          isNear = true;
          observer.disconnect();
        }
      },
      { root: scrollerOf(element), rootMargin: '800px 0px' }
    );

    observer.observe(element);

    return () => observer.disconnect();
  };

  const isBuilt = $derived(isWanted || isNear);
</script>

<div
  {@attach watch}
  style:min-height={isBuilt ? undefined : `calc(${lines} * var(--line-height))`}
>
  {#if isBuilt}{@render children()}{/if}
</div>
