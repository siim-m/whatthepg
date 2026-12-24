<!-- @component A function's whole source, with how often each line ran. -->
<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import Dialog from '#lib/controls/Dialog.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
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

  const nameParts = $derived(
    functionIndex === undefined ? [] : Atlas.nameOf(atlas, functionIndex).split(/(?<=_)/u)
  );

  const startAtLine = (code: HTMLElement) => {
    const target = code.querySelector(`[data-line="${line}"]`);

    if (target instanceof HTMLElement) {
      code.scrollTop = target.offsetTop - code.clientHeight / 3;
    }

    code.focus({ preventScroll: true });
  };
</script>

<Dialog
  isOpen={functionIndex !== undefined}
  {onClose}
>
  {#snippet title()}
    <span class="font-mono">
      {#each nameParts as part, index (index)}{part}<wbr />{/each}()
    </span>
  {/snippet}
  {#snippet intro()}
    {#if functionIndex !== undefined}
      <svelte:boundary>
        {const { path, isGenerated, detail } = $derived(await lab.functionSource(functionIndex))}
        <SourceLink
          source={{ path, isGenerated }}
          line={detail.line}
        />
        {#snippet pending()}{@render place(functionIndex)}{/snippet}
        {#snippet failed()}{@render place(functionIndex)}{/snippet}
      </svelte:boundary>
      {const calls = $derived(
        runs.map(({ trace }) => Functions.callsOf(atlas, trace, functionIndex))
      )}
      <p class="tabular text-label text-muted mt-1">
        {calls.every((count) => count === 0) ? 'Not called' : `Called ${Functions.timesOf(calls)}`}
      </p>
    {/if}
  {/snippet}
  {#if functionIndex !== undefined}
    <svelte:boundary>
      {const source = $derived(await lab.functionSource(functionIndex))}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        class="relative min-h-0 grow overflow-y-auto overscroll-contain -outline-offset-3"
        role="region"
        aria-label="Source of {source.detail.name}"
        tabindex="0"
        {@attach startAtLine}
      >
        <CodeView
          {source}
          runs={runs.map(({ trace }) => Functions.hitsOf(atlas, trace, functionIndex))}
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
  {/if}
</Dialog>

{#snippet place(index: number)}
  <p class="text-muted flex max-w-full font-mono text-[0.8125rem]">
    <span class="truncate">{Atlas.pathOf(atlas, index)}</span>
    <span class="shrink-0">:{atlas.index.lines[index]}</span>
  </p>
{/snippet}
