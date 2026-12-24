<!-- @component What the map shows, for those who don't use a pointer or can't see it: every function that ran, by name. -->
<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import Dialog from '#lib/controls/Dialog.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import type { Run } from '#lib/run/Run.ts';
  import * as Functions from './Functions.ts';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly runs: ReadonlyArray<Run>;
    readonly isOpen: boolean;
    readonly onPick: (functionIndex: number) => void;
    readonly onClose: () => void;
  }

  const { atlas, runs, isOpen, onPick, onClose }: Props = $props();

  let wanted = $state('');

  const called = $derived(
    isOpen
      ? Functions.calledBy(
          atlas,
          runs.map(({ trace }) => trace)
        )
      : []
  );

  const isWanted = ({ functionIndex }: Functions.Called): boolean => {
    const text = `${Atlas.nameOf(atlas, functionIndex)}() ${Atlas.pathOf(atlas, functionIndex)}`;

    return text.toLowerCase().includes(wanted.trim().toLowerCase());
  };

  const found = $derived(called.filter(isWanted));

  const groups = $derived(
    runs.length === 1
      ? [{ name: undefined, functions: found }]
      : [
          { name: 'Only the blue query', functions: found.filter(({ calls: [, b] }) => b === 0) },
          { name: 'Only the orange query', functions: found.filter(({ calls: [a] }) => a === 0) },
          {
            name: 'Both queries',
            functions: found.filter(({ calls }) => calls.every((count) => count > 0)),
          },
        ].filter(({ functions }) => functions.length > 0)
  );
</script>

<Dialog
  {isOpen}
  onClose={() => {
    wanted = '';
    onClose();
  }}
>
  {#snippet title()}
    {Format.plural(called.length, 'function', 'functions')}
  {/snippet}
  {#snippet intro()}
    <p class="text-label text-muted">In the order they were first called.</p>
    <label class="text-label mt-2 flex max-w-[24rem] items-center gap-3">
      <span class="shrink-0">Name or file</span>
      <input
        class="rounded-control border-ink bg-paper min-h-11 min-w-0 grow border-2 px-3 pt-0.5 font-mono sm:text-[0.875rem]"
        type="search"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        bind:value={wanted}
      />
    </label>
  {/snippet}
  <div class="min-h-0 grow overflow-y-auto overscroll-contain px-5 pb-5">
    {#each groups as { name, functions } (name)}
      {#if name !== undefined}
        <h3 class="mt-5 mb-1 text-[1.0625rem] font-bold">
          {name}: {Format.count(functions.length)}
        </h3>
      {/if}
      <ul>
        {#each functions as { functionIndex, calls } (functionIndex)}
          <li class="border-rule border-b">
            <button
              type="button"
              class="group grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 pt-2 pb-1.5 text-left font-mono text-[0.8125rem] sm:grid-cols-[auto_minmax(0,1fr)_auto]"
              onclick={() => onPick(functionIndex)}
            >
              <span
                class="group-hover:decoration-ink truncate font-bold underline decoration-transparent underline-offset-4"
              >
                {Atlas.nameOf(atlas, functionIndex)}()
              </span>
              <span
                class="text-muted max-sm:col-span-2 max-sm:row-start-2 max-sm:wrap-anywhere sm:truncate"
              >
                {Atlas.pathOf(atlas, functionIndex)}
              </span>
              <span class="tabular text-label text-muted font-sans">
                {Functions.timesOf(calls.filter((count) => count > 0))}
              </span>
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="text-label mt-5">None of them has that in its name or path.</p>
    {/each}
  </div>
</Dialog>
