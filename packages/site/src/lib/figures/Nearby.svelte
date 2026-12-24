<!-- @component Builds its content once it comes near the screen, holding its place while it loads. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    /** Room to hold, in rem, so that the page doesn't jump. */
    readonly height: number;
    readonly children: Snippet;
  }

  const { height, children }: Props = $props();

  let isNear = $state(false);

  const watch = (element: HTMLElement) => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) {
          isNear = true;
          observer.disconnect();
        }
      },
      { rootMargin: '1200px 0px' }
    );

    observer.observe(element);

    return () => observer.disconnect();
  };
</script>

<div {@attach watch}>
  {#if isNear}
    <svelte:boundary>
      {@render children()}
      {#snippet pending()}
        <div style:min-height="{height}rem"></div>
      {/snippet}
      {#snippet failed(_, reset)}
        <p class="column text-label py-10">
          This figure could not load.
          <button
            type="button"
            class="font-bold underline underline-offset-4"
            onclick={reset}
          >
            Try again
          </button>
        </p>
      {/snippet}
    </svelte:boundary>
  {:else}
    <div style:min-height="{height}rem"></div>
  {/if}
</div>
