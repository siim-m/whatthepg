<!-- @component A function's whole source, with how often each line ran. -->
<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import SourceLink from '#lib/figures/SourceLink.svelte';
  import * as Functions from '#lib/map/Functions.ts';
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
  const titleId = $props.id();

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

  const describe = (calls: ReadonlyArray<number>): string => {
    const [a = 0, b] = calls;

    if (calls.every((count) => count === 0)) return 'Not called';

    return b === undefined
      ? `Called ${Format.plural(a, 'time', 'times')}`
      : `Called ${Format.count(a)} and ${Format.plural(b, 'time', 'times')}`;
  };
</script>

<dialog
  {@attach show}
  class="rounded-sign bg-paper text-ink backdrop:bg-ink/60 m-auto h-[min(48rem,92svh)] w-[min(64rem,96vw)] flex-col overflow-hidden open:flex"
  aria-labelledby={titleId}
  onclose={onClose}
  onclick={(event) => {
    if (event.target === event.currentTarget) onClose();
  }}
>
  {#if functionIndex !== undefined}
    {const hits = $derived(runs.map(({ trace }) => Functions.hitsOf(atlas, trace, functionIndex)))}
    <header class="border-rule flex items-start justify-between gap-6 border-b px-5 pt-4 pb-3">
      <div class="min-w-0">
        <h2
          id={titleId}
          class="font-mono text-lg leading-snug font-bold wrap-anywhere"
        >
          {#each Atlas.nameOf(atlas, functionIndex).split(/(?<=_)/u) as part, index (index)}
            {part}<wbr />
          {/each}()
        </h2>
        <svelte:boundary>
          {const { path, isGenerated, detail } = $derived(await lab.functionSource(functionIndex))}
          <SourceLink
            source={{ path, isGenerated }}
            line={detail.line}
          />
          {#snippet pending()}{@render place()}{/snippet}
          {#snippet failed()}{@render place()}{/snippet}
        </svelte:boundary>
        <p class="tabular text-label text-muted mt-1">
          {describe(hits.map((hitsOf) => hitsOf(0)))}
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
    <svelte:boundary>
      {const source = $derived(await lab.functionSource(functionIndex))}
      <div
        class="relative min-h-0 grow overflow-y-auto"
        {@attach scrollToLine}
      >
        <CodeView
          {source}
          runs={hits}
          range={{ from: Math.max(1, source.detail.line - 1), to: source.detail.end }}
          focus={line === undefined ? undefined : { from: line, to: line }}
          hasCounts
        />
      </div>
      {#snippet pending()}
        <p class="text-label text-muted px-5 py-4">Loading the source.</p>
      {/snippet}
      {#snippet failed(_, reset)}
        <p class="text-label px-5 py-4">
          The source could not load.
          <button
            type="button"
            class="font-bold underline underline-offset-4"
            onclick={reset}
          >
            Try again
          </button>
        </p>
      {/snippet}
    </svelte:boundary>

    {#snippet place()}
      <p class="text-muted flex max-w-full font-mono text-[0.8125rem]">
        <span class="truncate">{Atlas.pathOf(atlas, functionIndex)}</span>
        <span class="shrink-0">:{atlas.index.lines[functionIndex]}</span>
      </p>
    {/snippet}
  {/if}
</dialog>
