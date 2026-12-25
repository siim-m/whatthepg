<!-- @component A story's line of C, with what each side saw there. -->
<script lang="ts">
  import DecidingLine from '#lib/figures/DecidingLine.svelte';
  import RecordedPair from '#lib/figures/RecordedPair.svelte';
  import type { Story } from './Stories.ts';

  const { story }: { readonly story: Story } = $props();
</script>

<svelte:boundary>
  <RecordedPair name={story.recording}>
    {#snippet children(pair)}
      <DecidingLine
        {pair}
        {...story.line}
        labels={story.labels}
      />
    {/snippet}
  </RecordedPair>
  {#snippet pending()}
    <p class="text-label text-muted min-h-[24rem]">Loading the code.</p>
  {/snippet}
  {#snippet failed(_, reset)}
    <p class="text-label min-h-[24rem]">
      The code could not load.
      <button
        type="button"
        class="min-h-11 font-bold underline underline-offset-4"
        onclick={reset}
      >
        Try again
      </button>
    </p>
  {/snippet}
</svelte:boundary>
