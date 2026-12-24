<!-- @component Builds its content once it comes near the screen, holding its place while it loads. -->
<script
  lang="ts"
  module
>
  /** Room to hold for a figure, in rem, as it was measured on screens of 390, 820 and 1440 pixels. */
  export interface Height {
    readonly phone: number;
    readonly tablet: number;
    readonly desktop: number;
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { keepBelowInPlace, watchHeight } from '#lib/reading/ReadersPlace.ts';

  interface Props {
    /** About as high as the content will be. */
    readonly height: Height;
    /** Whether to build it now, wherever the reader is. */
    readonly isWanted?: boolean;
    readonly children: Snippet;
  }

  const { height, isWanted = false, children }: Props = $props();

  let isNear = $state(false);

  const watch = (room: HTMLElement) => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) {
          isNear = true;
          observer.disconnect();
        }
      },
      { rootMargin: '1200px 0px' }
    );

    observer.observe(room);

    return () => observer.disconnect();
  };

  // WARNING: a figure measures itself before it knows its height, so its room is held until that is done.
  const fitRoom = (content: HTMLElement) => {
    const room = content.parentElement;

    if (room === null) return undefined;

    const isInner = room.parentElement?.closest('.room') instanceof Element;
    const fit = (): void => room.classList.remove('is-held');
    let stop: (() => void) | undefined;

    const request = requestAnimationFrame(() => {
      // WARNING: when a room within another is above the screen, the outer one's height is already looked after.
      if (isInner && room.getBoundingClientRect().bottom <= 0) fit();
      else keepBelowInPlace(room, fit);

      if (!isInner) stop = watchHeight(room);
    });

    return () => {
      cancelAnimationFrame(request);
      stop?.();
    };
  };
</script>

<div
  {@attach watch}
  class="room is-held"
  style:--phone="{height.phone}rem"
  style:--tablet="{height.tablet}rem"
  style:--desktop="{height.desktop}rem"
>
  {#if isNear || isWanted}
    <svelte:boundary>
      <div {@attach fitRoom}>{@render children()}</div>
      {#snippet pending()}{/snippet}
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
  {/if}
</div>

<style>
  .is-held {
    height: var(--phone);
    overflow: clip;
  }

  @media (width >= 40rem) {
    .is-held {
      height: var(--tablet);
    }
  }

  @media (width >= 64rem) {
    .is-held {
      height: var(--desktop);
    }
  }
</style>
