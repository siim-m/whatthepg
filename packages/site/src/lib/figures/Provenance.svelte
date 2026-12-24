<!-- @component Says where a figure's numbers were measured, or why there are no newer ones. -->
<script lang="ts">
  import { getLab } from '#lib/data/Lab.svelte.ts';

  interface Props {
    readonly isLive: boolean;
    /** Whether Postgres is working on newer numbers. */
    readonly isRunning?: boolean;
    /** Why Postgres has no newer numbers. */
    readonly failure?: string | undefined;
  }

  const { isLive, isRunning = false, failure }: Props = $props();

  const lab = getLab();
</script>

<p
  class={['text-label mt-3 min-h-6', failure === undefined ? 'text-muted' : 'text-orange-deep']}
  role="status"
>
  {#if isRunning}
    {lab.engine._tag === 'Ready'
      ? 'Running it in this tab.'
      : 'This runs when Postgres has loaded.'}
  {:else if failure !== undefined}
    {failure}
  {:else if isLive}
    Measured just now, by the Postgres in this tab.
  {:else if lab.engine._tag === 'Ready'}
    Measured by the same Postgres when this page was built. Change something to run it here.
  {:else}
    Measured by the same Postgres when this page was built.
  {/if}
</p>
