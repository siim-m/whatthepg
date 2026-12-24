<!-- @component Where a trial stands: loading, running, failed, or done and by whom. -->
<script lang="ts">
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import type { Task } from '#lib/run/Task.svelte.ts';

  interface Props {
    readonly task: Task;
    readonly hasResults: boolean;
    /** Whether a query was edited since the results came in. */
    readonly isEdited: boolean;
  }

  const { task, hasResults, isEdited }: Props = $props();

  const lab = getLab();

  // WARNING: some web servers unpack the files on the way out, which makes for more bytes than were expected.
  const percentLoaded = $derived(
    lab.engine._tag === 'Downloading' && lab.engine.total > 0
      ? Math.min(100, Math.round((lab.engine.received / lab.engine.total) * 100))
      : 0
  );
</script>

{#if task.isRunning && lab.engine._tag !== 'Ready'}
  <p
    class="text-label text-muted mt-3 min-h-6"
    role="status"
  >
    Loading Postgres, {percentLoaded}%. Both queries run after that.
  </p>
{:else if task.isRunning || task.failure !== undefined || (hasResults && !isEdited)}
  <Provenance
    isLive
    isRunning={task.isRunning}
    failure={task.failure}
  />
{:else}
  <p
    class="text-label text-muted mt-3 min-h-6"
    role="status"
  >
    {hasResults ? 'You changed the queries. The results below are from before.' : ''}
  </p>
{/if}
