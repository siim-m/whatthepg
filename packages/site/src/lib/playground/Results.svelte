<!-- @component What two scripts did, side by side, from the numbers down to every step. -->
<script
  lang="ts"
  module
>
  const views = ['Map', 'Where they part', 'Plans', 'Step through', 'Rows'] as const;

  export type View = (typeof views)[number];
</script>

<script lang="ts">
  import SourceDialog from '#lib/code/SourceDialog.svelte';
  import Button from '#lib/controls/Button.svelte';
  import ForkSign from '#lib/figures/ForkSign.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import SourceMap from '#lib/map/SourceMap.svelte';
  import * as Run from '#lib/run/Run.ts';
  import ForkList from './ForkList.svelte';
  import Plans from './Plans.svelte';
  import { presetOf } from './Presets.ts';
  import Rows from './Rows.svelte';
  import Side from './Side.svelte';
  import StepThrough from './StepThrough.svelte';
  import type { Stop, Trial } from './Trial.ts';

  interface Props {
    readonly trial: Trial;
    readonly view: View;
    readonly onView: (view: View) => void;
    /** Which of the queries were edited since they ran. */
    readonly isEdited: { readonly a: boolean; readonly b: boolean };
  }

  const { trial, view, onView, isEdited }: Props = $props();

  const { atlas, map, pair, stops } = $derived(trial);

  let opened = $state.raw<{ readonly functionIndex: number; readonly line: number }>();

  const whyUnrecorded = (letter: string, run: Run.Run, stop: Stop | undefined): Array<string> => {
    if (stop !== undefined) {
      return [`${letter} failed at statement ${stop.statement} of ${stop.of}`];
    }

    // WARNING: a query that runs into a limit while it warms the caches is not tried again with the recorder on.
    return run.trace.eventCount === 0 ? [`${letter} failed while warming the caches`] : [];
  };

  const unrecorded = $derived([
    ...whyUnrecorded('A', pair[0], stops[0]),
    ...whyUnrecorded('B', pair[1], stops[1]),
  ]);

  const factsOf = (run: Run.Run): ReadonlyArray<string> => {
    if (run.reply.error !== undefined) return ['Failed'];

    // WARNING: pages are counted by the steps of a plan, so without one that ran there is no count.
    const hasPages = run.plans.some((plan) => plan['Shared Hit Blocks'] !== undefined);

    return [
      Format.duration(run.milliseconds),
      ...(hasPages ? [Format.plural(Run.pages(run), 'page', 'pages')] : []),
      `${Format.roughly(run.totals.calls)} calls`,
    ];
  };

  const titleOf = (letter: string, wasEdited: boolean): string =>
    wasEdited ? `${letter} before your change` : letter;
</script>

{#snippet both(content: typeof rows)}
  <div class="column-wide grid gap-x-12 gap-y-10 lg:grid-cols-2">
    <Side side="A">{@render content(pair[0])}</Side>
    <Side side="B">{@render content(pair[1])}</Side>
  </div>
{/snippet}

{#snippet rows(run: Run.Run)}<Rows {run} />{/snippet}

{#snippet plans(run: Run.Run)}
  <Plans
    {atlas}
    {run}
  />
{/snippet}

{#if unrecorded.length === 0}
  <div class="column-wide">
    <ForkSign
      a={{ title: titleOf('A', isEdited.a), facts: factsOf(pair[0]) }}
      b={{ title: titleOf('B', isEdited.b), facts: factsOf(pair[1]) }}
    />
    <div
      class="mt-8 flex flex-wrap gap-2"
      role="group"
      aria-label="What to look at"
    >
      {#each views as candidate (candidate)}
        <Button
          isPressed={view === candidate}
          onPress={() => onView(candidate)}
        >
          {candidate}
        </Button>
      {/each}
    </div>
  </div>
  <div class="mt-6">
    {#if view === 'Map'}
      <div class="relative mx-3 h-[34rem] sm:h-[36rem]">
        <SourceMap
          {atlas}
          data={map}
          runs={pair}
          clock={1}
          onOpen={(functionIndex, line) => (opened = { functionIndex, line })}
        />
      </div>
    {:else if view === 'Where they part'}
      <div class="column-wide">
        <svelte:boundary>
          <ForkList
            {atlas}
            {pair}
            opensAt={presetOf(trial.queries)?.fork}
          />
          {#snippet pending()}<div class="min-h-[36rem]"></div>{/snippet}
          {#snippet failed(_, reset)}
            <p class="py-6 text-[1.0625rem]">
              The code of these forks could not load.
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
      </div>
    {:else if view === 'Plans'}
      {@render both(plans)}
    {:else if view === 'Step through'}
      <div class="column-wide">
        <StepThrough
          {atlas}
          {pair}
        />
      </div>
    {:else}
      {@render both(rows)}
    {/if}
  </div>
  <SourceDialog
    {atlas}
    runs={pair}
    functionIndex={opened?.functionIndex}
    line={opened?.line}
    onClose={() => (opened = undefined)}
  />
{:else}
  <p class="column-wide mb-8 text-[1.0625rem]">
    {unrecorded.join(', and ')}. Only the last run of the last statement is recorded, so there is
    nothing to compare.
  </p>
  {@render both(rows)}
{/if}
