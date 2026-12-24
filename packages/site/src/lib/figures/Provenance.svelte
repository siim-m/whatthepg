<!-- @component Says where a figure's numbers were measured. -->
<script lang="ts">
  import { getLab } from '#lib/data/Lab.svelte.ts';

  interface Props {
    readonly isLive: boolean;
    /** Whether Postgres is working on newer numbers. */
    readonly isRunning?: boolean;
  }

  const { isLive, isRunning = false }: Props = $props();

  const lab = getLab();
</script>

<p
  class="text-label text-muted mt-3 min-h-6"
  role="status"
>
  {#if isRunning}
    Running it in this tab.
  {:else if isLive}
    Measured just now, by the Postgres in this tab.
  {:else if lab.engine._tag === 'Ready'}
    Measured by the same Postgres when this page was built. Change something to run it here.
  {:else}
    Measured by the same Postgres when this page was built.
  {/if}
</p>
