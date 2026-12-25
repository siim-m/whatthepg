<!-- @component One lookup from text to row, a stop at a time, with the values it had there. -->
<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import CodeView from '#lib/code/CodeView.svelte';
  import type * as Values from '#lib/code/Values.ts';
  import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import SourceLink from '#lib/figures/SourceLink.svelte';
  import type { Run } from '#lib/run/Run.ts';
  import BinarySearch from './BinarySearch.svelte';
  import { byLine } from './ByLine.ts';
  import * as Call from './Call.ts';
  import Message from './Message.svelte';
  import { factsOf, locate, steps } from './Steps.ts';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly run: Run;
    /** Opens the time machine at an event. */
    readonly onVisit: (event: number) => void;
  }

  const { atlas, run, onVisit }: Props = $props();

  const lab = getLab();
  const maxValues = 2;
  const maxColumns = 82;

  const facts = $derived(factsOf(atlas, run));

  const stops = $derived(
    steps.flatMap((step) => {
      const stop = locate(atlas, run, step);

      return stop === undefined ? [] : [{ step, stop }];
    })
  );

  const latestOf = (notes: ReadonlyArray<Values.Note>): string => {
    const texts = notes.map(({ text }) => text);
    const latest = [...new Set(texts.slice(-maxValues))].join(', ');

    return texts.length > maxValues && new Set(texts).size > 1 ? `… ${latest}` : latest;
  };

  const latestValuesThatFit = (
    source: FunctionSource,
    focus: number,
    notes: ReadonlyArray<Values.Note>
  ): ReadonlyMap<number, string> =>
    new Map(
      [...byLine(notes)].flatMap(([line, found]) => {
        const text = latestOf(found);
        const code = (source.lines[line - 1] ?? '').replaceAll('\t', '    ');

        return line === focus || code.length + text.length < maxColumns ? [[line, text]] : [];
      })
    );
</script>

<ol class="journey">
  {#each stops as { step, stop } (step.title)}
    {const source = $derived(await lab.functionSource(stop.functionIndex))}
    {const call = $derived(Call.read(atlas, run.trace, source, stop.frame))}
    {const event = $derived(Call.lastEventAt(call, step.line) ?? 0)}
    <li class="stop">
      <div class="text">
        <h3 class="text-[1.625rem] leading-tight font-extrabold">{step.title}</h3>
        <p class="mt-2.5 text-[1.0625rem] leading-relaxed">{step.text(facts)}</p>
        <button
          type="button"
          class="tabular text-label text-muted decoration-rule hover:text-ink hover:decoration-ink mt-3 text-left underline underline-offset-4 pointer-coarse:mt-1 pointer-coarse:min-h-11"
          onclick={() => onVisit(event)}
        >
          Event {Format.count(event + 1)} of {Format.count(run.trace.eventCount)}
        </button>
      </div>
      <figure
        class="rounded-control border-rule bg-paper min-w-0 self-start overflow-hidden border"
      >
        <figcaption class="border-rule bg-ground border-b px-4 pt-2 pb-1.5">
          <SourceLink
            {source}
            line={step.line}
          />
        </figcaption>
        <CodeView
          {source}
          runs={[call.hits]}
          range={{ from: step.line - step.before, to: step.line + step.after }}
          focus={{ from: step.line, to: step.line }}
          values={latestValuesThatFit(source, step.line, call.notes)}
        />
        {#if step.functionName === '_bt_binsrch'}
          <div class="border-rule border-t px-4 py-4">
            <BinarySearch
              {atlas}
              {run}
              {source}
            />
          </div>
        {:else if step.functionName === 'printtup'}
          <div class="border-rule border-t px-4 py-4"><Message {run} /></div>
        {/if}
      </figure>
    </li>
  {/each}
</ol>

<style>
  .journey {
    --road: 10px;

    display: grid;
  }

  .stop {
    position: relative;
    display: grid;
    gap: 1.25rem;
    padding: 0 0 3.5rem 2rem;
  }

  .stop::before {
    position: absolute;
    top: 0.75rem;
    bottom: -0.75rem;
    left: 0;
    width: var(--road);
    background: var(--color-blue);
    content: '';
  }

  .stop:last-child::before {
    display: none;
  }

  .stop::after {
    position: absolute;
    top: 0.3125rem;
    left: calc(var(--road) / 2 - 0.6875rem);
    width: 1.375rem;
    height: 1.375rem;
    border: 5px solid var(--color-blue);
    border-radius: 50%;
    background: var(--color-paper);
    content: '';
  }

  @media (width >= 40rem) {
    .stop {
      padding-left: 2.5rem;
    }
  }

  @media (width >= 64rem) {
    .stop {
      grid-template-columns: 18.5rem 1fr;
      gap: 2.5rem;
      padding-left: 3.5rem;
    }
  }
</style>
