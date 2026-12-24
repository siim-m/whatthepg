<!-- @component One line above the map: what is loading, what Postgres is doing, or what it answered. -->
<script lang="ts">
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import Reply from './Reply.svelte';
  import type { Outcome } from './Shop.svelte.ts';

  interface Props {
    /** Whether the map is on the page, or why it isn't. */
    readonly map: 'Loading' | 'Ready' | 'Failed';
    readonly mapFileBytes: number;
    readonly outcome: Outcome | undefined;
    readonly isRunning: boolean;
    readonly hasStartedOver: boolean;
    readonly failure: string | undefined;
    readonly onRetry: () => void;
  }

  const { map, mapFileBytes, outcome, isRunning, hasStartedOver, failure, onRetry }: Props =
    $props();

  const lab = getLab();

  const almost = 99;

  // WARNING: some web servers unpack the files on the way, and then more bytes arrive than there are to fetch.
  const percent = (received: number, total: number): number =>
    total === 0 ? 0 : Math.min(almost, Math.floor((received / total) * 100));

  const engineProgress = $derived(
    lab.engine._tag === 'Downloading' ? percent(lab.engine.received, lab.engine.total) : 0
  );

  const isEngineLoading = $derived(
    lab.engine._tag === 'Downloading' || lab.engine._tag === 'Asleep'
  );
</script>

<div
  class="mt-2 min-h-[calc(var(--text-label)*var(--text-label--line-height))]"
  role="status"
>
  {#if map === 'Failed'}
    <p class="text-label text-orange-deep font-semibold">
      The map could not load.
      <button
        type="button"
        class="font-bold underline underline-offset-4"
        onclick={onRetry}
      >
        Try again
      </button>
    </p>
  {:else if map === 'Loading'}
    <p class="text-label text-muted">
      Loading the map{@render share(percent(lab.mapBytes, mapFileBytes))}.
    </p>
  {:else if failure !== undefined}
    <p class="text-label">
      <span class="text-orange-deep font-semibold">{failure}</span>
      {#if isEngineLoading}
        <span class="text-muted">Loading Postgres again{@render share(engineProgress)}.</span>
      {/if}
    </p>
  {:else if isRunning}
    <p class="text-label text-muted">Running it in this tab.</p>
  {:else if lab.engine._tag === 'Failed'}
    <p class="text-label text-muted">
      Postgres could not start in this browser, so this page shows recordings.
    </p>
  {:else if isEngineLoading}
    <p class="text-label text-muted">
      Loading Postgres{@render share(engineProgress)}. This is a recording.
    </p>
  {:else if hasStartedOver}
    <p class="text-label">Both tables are as they were at the start.</p>
  {:else if outcome !== undefined}
    <Reply {outcome} />
  {/if}
</div>

{#snippet share(percentage: number)}
  <span
    class="tabular"
    aria-hidden="true"
  >
    , {percentage}%
  </span>
{/snippet}
