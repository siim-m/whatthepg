<!-- @component Where a trial stands: loading, running, failed, or done and by whom. -->
<script lang="ts">
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import { percentOf } from '#lib/data/Progress.ts';
  import type { Task } from '#lib/run/Task.svelte.ts';

  interface Props {
    readonly task: Task;
    readonly hasResults: boolean;
    /** Whether a query was edited since the results came in. */
    readonly isEdited: boolean;
    readonly onRetry: () => void;
    /** Takes the reader to the results, where those are out of sight. */
    readonly onSeeResults?: () => void;
  }

  const { task, hasResults, isEdited, onRetry, onSeeResults }: Props = $props();

  const lab = getLab();
  const { engine } = $derived(lab);

  const link =
    'relative text-ink font-bold underline underline-offset-4 pointer-coarse:after:absolute pointer-coarse:after:-inset-3';

  const failure = $derived(engine._tag === 'Failed' ? engine.reason : task.failure);
</script>

<p class="text-label text-muted mt-3 min-h-6">
  {#if task.isRunning && engine._tag === 'Downloading'}
    Loading Postgres<span
      class="tabular"
      aria-hidden="true"
    >
      , {percentOf(engine.received, engine.total)}%
    </span>. Both queries run after that.
  {:else if task.isRunning}
    Running both in this tab.
  {:else if failure !== undefined}
    <span class="text-orange-deep font-semibold">{failure}</span>
    {#if engine._tag === 'Failed' && engine.canRetry}
      <button
        type="button"
        class={link}
        onclick={onRetry}
      >
        Try again
      </button>
    {/if}
  {:else if hasResults}
    {isEdited
      ? 'You changed the queries. The results are from before.'
      : 'Measured just now, by the Postgres in this tab.'}
    {#if onSeeResults !== undefined}
      <button
        type="button"
        class={link}
        onclick={onSeeResults}
      >
        See the results
      </button>
    {/if}
  {/if}
</p>
