<!-- @component A function's whole source, with how often each line ran. -->
<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import SourceLink from '#lib/figures/SourceLink.svelte';
  import type { Run } from '#lib/run/Run.ts';
  import CodeView from './CodeView.svelte';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly runs: ReadonlyArray<Run>;
    /** The function to show; undefined keeps the dialog closed. */
    readonly functionIndex: number | undefined;
    readonly line: number | undefined;
    readonly onClose: () => void;
  }

  const { atlas, runs, functionIndex, line, onClose }: Props = $props();

  const lab = getLab();
  const numbers = new Intl.NumberFormat('en-US');
  const base = $derived(atlas.baseOfFunction[functionIndex ?? 0] ?? 0);
  const calls = $derived(runs.map((run) => run.trace.counts[base] ?? 0));

  const show = (dialog: HTMLDialogElement) => {
    $effect(() => {
      if (functionIndex === undefined) dialog.close();
      else if (!dialog.open) dialog.showModal();
    });
  };

  const scrollToLine = (container: HTMLElement) => {
    const target = container.querySelector(`[data-line="${line}"]`);

    if (target instanceof HTMLElement) {
      container.scrollTop = target.offsetTop - container.clientHeight / 3;
    }
  };
</script>

<dialog
  {@attach show}
  class="rounded-sign bg-paper text-ink backdrop:bg-ink/60 m-auto h-[min(48rem,92svh)] w-[min(64rem,96vw)] flex-col overflow-hidden open:flex"
  onclose={onClose}
  onclick={(event) => {
    if (event.target === event.currentTarget) onClose();
  }}
>
  {#if functionIndex !== undefined}
    <svelte:boundary>
      {const source = $derived(await lab.functionSource(functionIndex))}
      <header class="border-rule flex items-start justify-between gap-6 border-b px-5 pt-4 pb-3">
        <div class="min-w-0">
          <h2 class="truncate font-mono text-lg font-bold">{source.detail.name}()</h2>
          <SourceLink
            {source}
            line={source.detail.line}
          />
          <p class="tabular text-label text-muted mt-1">
            {calls.every((count) => count === 0)
              ? 'Not called'
              : `Called ${calls.map((count) => numbers.format(count)).join(' and ')} times`}
          </p>
        </div>
        <button
          type="button"
          class="rounded-control border-ink hover:bg-ground h-11 border-2 px-4 pt-0.5 font-bold"
          onclick={onClose}
        >
          Close
        </button>
      </header>
      <div
        class="relative min-h-0 grow overflow-y-auto"
        {@attach scrollToLine}
      >
        <CodeView
          {source}
          runs={runs.map((run) => (region: number) => run.trace.counts[base + region] ?? 0)}
          range={{ from: Math.max(1, source.detail.line - 1), to: source.detail.end }}
          focus={line === undefined ? undefined : { from: line, to: line }}
          hasCounts
        />
      </div>
      {#snippet pending()}{/snippet}
    </svelte:boundary>
  {/if}
</dialog>
