<!-- @component Where the numbers of a story come from, and how far Postgres is with newer ones. -->
<script lang="ts">
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import { percentOf } from '#lib/data/Progress.ts';
  import type { Measured } from './Measured.svelte.ts';
  import type { Story } from './Stories.ts';

  const { measured, story }: { readonly measured: Measured; readonly story: Story } = $props();

  const lab = getLab();

  const failure = $derived(
    lab.engine._tag === 'Failed' ? lab.engine.reason : measured.task.failure
  );
</script>

<p
  class="text-label text-muted mt-3 min-h-11"
  role="status"
>
  {#if failure !== undefined && !measured.task.isRunning}
    <span class="text-orange-deep font-semibold">{failure}</span>
    These numbers are from when the page was built.
  {:else if measured.task.isRunning}
    {#if lab.engine._tag === 'Downloading'}
      Postgres is loading<span aria-hidden="true">
        , {percentOf(lab.engine.received, lab.engine.total)}%
      </span>. Until then, these are numbers from when the page was built.
    {:else}
      Postgres is running both in this tab.
    {/if}
  {:else if measured.isLive(story)}
    Measured just now, by the Postgres in this tab.
    <button
      type="button"
      class="text-ink min-h-11 underline underline-offset-4"
      onclick={() => measured.run(story)}
    >
      Run both again
    </button>
  {:else}
    Measured by the same Postgres when this page was built.
    <button
      type="button"
      class="text-ink min-h-11 underline underline-offset-4"
      onclick={() => measured.run(story)}
    >
      Run both here
    </button>
  {/if}
</p>
