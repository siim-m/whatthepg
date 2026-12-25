<!-- @component The places where two runs part, and the code at the one that is picked. -->
<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import { untrack } from 'svelte';
  import CodeView from '#lib/code/CodeView.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import SourceLink from '#lib/figures/SourceLink.svelte';
  import * as Decide from '#lib/run/Decide.ts';
  import Braid from './Braid.svelte';
  import { overview, startAt } from './Places.ts';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly pair: Decide.Pair;
    /** Where to start, if the runs part there; otherwise at the fork that says most. */
    readonly opensAt?: { readonly functionName: string; readonly line: number } | undefined;
    /** What to call each run in front of what it saw. */
    readonly labels?: readonly [a: string, b: string];
  }

  const { atlas, pair, opensAt, labels = ['A', 'B'] }: Props = $props();

  const lab = getLab();
  const comparison = $derived(Decide.compare(atlas, pair));

  const seen = $derived(await overview(atlas, pair, comparison.forks, lab.functionSource));
  const places = $derived(seen.places);

  let picked = $state.raw<{ readonly pair: Decide.Pair; readonly index: number }>();

  const index = $derived(picked?.pair === pair ? picked.index : startAt(places, opensAt));
  const place = $derived(places[index]);

  const pick = (wanted: number): void => {
    picked = { pair: untrack(() => pair), index: wanted };
  };

  const context = { before: 5, after: 12 };

  const notes = $derived(
    place === undefined
      ? []
      : (['A', 'B'] as const).flatMap((side, run) => {
          const at = run === 0 ? 0 : 1;
          const text = place.saw[at];

          return text === undefined
            ? []
            : [{ line: place.lastLine, side, text: `${labels[at]}: ${text}` }];
        })
  );

  const partOnlyIn = $derived.by(() => {
    if (seen.asides.has('Expression')) {
      return 'The two part where Postgres works out an expression, in ExecInterpExpr(). That function jumps through a list of steps, which this view can’t follow.';
    }

    const isAboutText = seen.asides.has('Text');

    if (!isAboutText) return 'The two part only in housekeeping, such as caches, locks and memory.';

    return seen.asides.has('Housekeeping')
      ? 'The two part only where Postgres reads the text, in the scanner and the grammar, and in housekeeping such as caches and memory.'
      : 'The two part only where Postgres reads the text, in the scanner and the grammar.';
  });

  const hasSameCounts = $derived(
    pair[0].trace.counts.every((count, site) => count === pair[1].trace.counts[site])
  );
</script>

{#if place === undefined}
  <p class="py-6 text-[1.0625rem]">
    {#if seen.total > 0}
      {partOnlyIn}
    {:else if hasSameCounts}
      Both queries went the same way through the code, step for step.
    {:else}
      Both queries took the same turns. They differ only in how often they did some of it.
    {/if}
  </p>
{:else}
  <Braid
    forks={places.map(({ fork }) => fork)}
    events={[pair[0].trace.eventCount, pair[1].trace.eventCount]}
    selected={index}
    onSelect={pick}
  />
  <div class="mt-1 mb-4 flex items-center gap-2.5 lg:hidden">
    <button
      type="button"
      class="step"
      disabled={index === 0}
      onclick={() => pick(index - 1)}
    >
      Previous
    </button>
    <button
      type="button"
      class="step"
      disabled={index === places.length - 1}
      onclick={() => pick(index + 1)}
    >
      Next
    </button>
    <p class="tabular text-label ml-auto pt-0.5">Fork {index + 1} of {places.length}</p>
  </div>
  <div class="grid gap-6 lg:mt-2 lg:grid-cols-[20rem_1fr]">
    <ol class="max-lg:hidden">
      {#each places as { fork, source, line, times }, at (at)}
        <li class="border-rule border-b last:border-b-0">
          <button
            type="button"
            class={[
              'fork block w-full px-3 pt-2.5 pb-1.5 text-left',
              at === index ? 'bg-ink text-paper' : 'hover:bg-ground',
            ]}
            aria-pressed={at === index}
            onclick={() => pick(at)}
          >
            <span class="flex gap-3 font-mono text-[0.8125rem] font-bold">
              <span class="truncate">{Atlas.nameOf(atlas, fork.functionIndex)}</span>
              {#if times > 1}
                <span class={['ml-auto shrink-0', at === index ? 'text-quiet' : 'text-muted']}>
                  {Format.count(times)} times
                </span>
              {/if}
            </span>
            <span
              class={[
                'block truncate font-mono text-[0.8125rem]',
                at === index ? 'text-quiet' : 'text-muted',
              ]}
            >
              {source.lines[line - 1]?.trim()}
            </span>
          </button>
        </li>
      {/each}
    </ol>
    <figure class="rounded-control border-rule min-w-0 self-start overflow-hidden border">
      <figcaption class="border-rule bg-ground border-b px-4 pt-2 pb-1.5">
        <p class="truncate font-mono text-[0.8125rem] font-bold lg:hidden">
          {Atlas.nameOf(atlas, place.fork.functionIndex)}()
        </p>
        <SourceLink
          source={place.source}
          line={place.line}
        />
      </figcaption>
      <CodeView
        source={place.source}
        runs={place.hits}
        range={{
          from: Math.max(place.source.detail.line - 1, place.line - context.before),
          to: Math.min(place.source.detail.end, place.lastLine + context.after),
        }}
        focus={{ from: place.line, to: place.lastLine }}
        {notes}
      />
    </figure>
  </div>
  <p class="text-label text-muted mt-3 max-w-[46rem]">
    {#if seen.total > places.length}
      The runs part {Format.count(seen.total)} times in all. This shows the places that say most,
      and leaves out the scanner, the grammar, memory and caches.
    {/if}
    {#if !comparison.isWhole}
      The runs were too long to log in full, so there can be more.
    {/if}
  </p>
{/if}

<style>
  .fork:focus-visible {
    outline-offset: -3px;
  }

  .step {
    min-height: 2.75rem;
    padding: 0.125rem 1rem 0;
    border: 2px solid var(--color-ink);
    border-radius: var(--radius-control);
    font-weight: 700;
  }

  .step:disabled {
    border-color: var(--color-quiet);
    color: var(--color-dim);
    cursor: default;
  }
</style>
