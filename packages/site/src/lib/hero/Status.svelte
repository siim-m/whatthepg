<!-- @component One line above the map: what is loading, what Postgres is doing, or what it answered. -->
<script lang="ts">
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import { percentOf } from '#lib/data/Progress.ts';
  import Reply from './Reply.svelte';
  import type { Outcome, Shop } from './Shop.svelte.ts';

  interface Props {
    /** Whether the map is on the page, or why it isn't. */
    readonly map: 'Loading' | 'Ready' | 'Failed';
    readonly mapFileBytes: number;
    readonly shop: Shop;
    readonly outcome: Outcome | undefined;
    readonly onReloadMap: () => void;
    readonly onRestart: () => void;
    readonly onOpenReply: () => void;
  }

  const { map, mapFileBytes, shop, outcome, onReloadMap, onRestart, onOpenReply }: Props = $props();

  const lab = getLab();

  const engineProgress = $derived(
    lab.engine._tag === 'Downloading' ? percentOf(lab.engine.received, lab.engine.total) : 0
  );

  const isEngineLoading = $derived(
    lab.engine._tag === 'Downloading' || lab.engine._tag === 'Asleep'
  );

  const isWaiting = $derived(shop.waiting !== undefined);
  const isRecording = $derived(outcome?.run.isLive === false);
</script>

<div
  class="mt-2 min-h-[calc(var(--text-label)*var(--text-label--line-height))] pointer-coarse:min-h-11"
  role="status"
>
  {#if map === 'Failed'}
    <p class="text-label text-orange-deep font-semibold">
      The map could not load.
      {@render again(onReloadMap)}
    </p>
  {:else if map === 'Loading'}
    <p class="text-label text-muted">
      Loading the map{@render share(percentOf(lab.mapBytes, mapFileBytes))}.
      {#if isWaiting}Your query runs after that.{/if}
    </p>
  {:else if lab.engine._tag === 'Failed'}
    <p class="text-label">
      <span class="text-orange-deep font-semibold">
        {lab.engine.reason}
        {#if lab.engine.canRetry}{@render again(onRestart)}{/if}
      </span>
      {#if isRecording}<span class="text-muted">This is a recording.</span>{/if}
    </p>
  {:else if isWaiting && isEngineLoading}
    <p class="text-label text-muted">
      Loading Postgres{@render share(engineProgress)}. Your query runs after that.
    </p>
  {:else if shop.task.failure !== undefined}
    <p class="text-label">
      <span class="text-orange-deep font-semibold">{shop.task.failure}</span>
      {#if isEngineLoading}
        <span class="text-muted">Loading Postgres again{@render share(engineProgress)}.</span>
      {/if}
    </p>
  {:else if shop.task.isRunning}
    <p class="text-label text-muted">Running it in this tab.</p>
  {:else if isEngineLoading}
    <p class="text-label text-muted">
      Loading Postgres{@render share(engineProgress)}. This is a recording.
    </p>
  {:else if shop.hasStartedOver}
    <p class="text-label">Both tables are as they were at the start.</p>
  {:else if outcome !== undefined}
    <Reply
      {outcome}
      onOpen={onOpenReply}
    />
  {/if}
</div>

{#snippet again(onPress: () => void)}
  <button
    type="button"
    class="font-bold underline underline-offset-4"
    onclick={onPress}
  >
    Try again
  </button>
{/snippet}

{#snippet share(percentage: number)}
  <span
    class="tabular"
    aria-hidden="true"
  >
    , {percentage}%
  </span>
{/snippet}
