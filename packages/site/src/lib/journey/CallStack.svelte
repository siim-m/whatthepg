<!-- @component The calls in progress at one moment of a run, the outermost first. -->
<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import type * as Trace from '@wyq/trace/Trace';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly trace: Trace.Trace;
    readonly frame: number;
    /** Whether to set the calls in a row that wraps, and to start with only the innermost few. */
    readonly isShort: boolean;
    readonly onMove: (event: number) => void;
  }

  const { atlas, trace, frame, isShort, onMove }: Props = $props();

  const shortLength = 3;

  let isExpanded = $state(false);

  const stack = $derived.by(() => {
    const frames: Array<number> = [];

    for (let at = frame; at !== -1; at = trace.frames.parent[at] ?? -1) frames.unshift(at);

    return frames;
  });

  const hidden = $derived(isShort && !isExpanded ? Math.max(0, stack.length - shortLength) : 0);

  const stayAtEnd = (container: HTMLElement) => {
    $effect(() => {
      if (stack.length > 0) container.scrollTop = container.scrollHeight;
    });
  };
</script>

{#snippet call(at: number)}
  <button
    type="button"
    class={[
      'max-w-full truncate py-0.5 text-left font-mono text-[0.8125rem] hover:underline pointer-coarse:min-h-11',
      at === frame ? 'font-bold' : 'text-muted',
    ]}
    aria-current={at === frame}
    onclick={() => onMove(trace.frames.start[at] ?? 0)}
  >
    {Atlas.nameOf(atlas, trace.frames.functionIndex[at] ?? 0)}
  </button>
{/snippet}

{#if isShort}
  <div class="px-5 pt-3 pb-2">
    <p class="text-label text-muted">Calls in progress</p>
    <ol class="flex flex-wrap items-center gap-x-2">
      {#if hidden > 0}
        <li>
          <button
            type="button"
            class="text-label decoration-rule hover:decoration-ink underline underline-offset-4 pointer-coarse:min-h-11"
            onclick={() => (isExpanded = true)}
          >
            {hidden} more
          </button>
        </li>
      {/if}
      {#each stack.slice(hidden) as at, index (at)}
        <li class="flex max-w-full min-w-0 items-center gap-x-2">
          {#if hidden + index > 0}
            <span
              class="text-dim"
              aria-hidden="true"
            >
              ›
            </span>
          {/if}
          {@render call(at)}
        </li>
      {/each}
    </ol>
  </div>
{:else}
  <p class="border-rule text-label text-muted border-b px-5 pt-2 pb-1.5 leading-[1.21875rem]">
    Calls in progress
  </p>
  <ol
    class="h-[27rem] overflow-y-auto px-5 py-3"
    {@attach stayAtEnd}
  >
    {#each stack as at (at)}<li>{@render call(at)}</li>{/each}
  </ol>
{/if}
