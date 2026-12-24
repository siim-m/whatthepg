<!-- @component A sheet over the page, which stays where it is until the sheet closes. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    readonly isOpen: boolean;
    /** Whether it is only as high as what is in it; otherwise it takes the screen, so that it can load into it. */
    readonly isSnug?: boolean;
    readonly title: Snippet;
    /** What stands under the title, and stays there while the rest scrolls. */
    readonly intro?: Snippet;
    readonly children: Snippet;
    readonly onClose: () => void;
  }

  const { isOpen, isSnug = false, title, intro, children, onClose }: Props = $props();

  const titleId = $props.id();

  const show = (dialog: HTMLDialogElement) => {
    $effect(() => {
      if (!isOpen) {
        dialog.close();
      } else if (!dialog.open) {
        // WARNING: over another dialog the page is dark already, and would get darker still.
        dialog.toggleAttribute('data-stacked', document.querySelector('dialog[open]') !== null);
        dialog.showModal();
      }
    });
  };
</script>

<dialog
  {@attach show}
  class={[
    'rounded-sign bg-paper text-ink backdrop:bg-ink/60 data-stacked:backdrop:bg-transparent m-auto w-[min(64rem,96vw)] flex-col overflow-hidden open:flex',
    isSnug ? 'max-h-[min(48rem,92svh)]' : 'h-[min(48rem,92svh)] max-h-none',
  ]}
  aria-labelledby={titleId}
  onclose={onClose}
  onclick={(event) => {
    if (event.target === event.currentTarget) onClose();
  }}
>
  {#if isOpen}
    <header class="border-rule grid grid-cols-[1fr_auto] gap-x-6 border-b px-5 pt-4 pb-3">
      <h2
        id={titleId}
        class="min-w-0 self-center text-lg leading-snug font-bold wrap-anywhere"
      >
        {@render title()}
      </h2>
      <button
        type="button"
        class={[
          'rounded-control border-ink hover:bg-ground h-11 border-2 px-4 pt-0.5 font-bold',
          intro !== undefined && 'row-span-2',
        ]}
        onclick={onClose}
      >
        Close
      </button>
      {#if intro !== undefined}
        <div class="col-start-1 min-w-0">{@render intro()}</div>
      {/if}
    </header>
    {@render children()}
  {/if}
</dialog>
