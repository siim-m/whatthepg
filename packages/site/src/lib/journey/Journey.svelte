<!-- @component One lookup from text to row, a stop at a time, with the values it had there. -->
<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import * as Explain from '@wyq/trace/Explain';
  import CodeView from '#lib/code/CodeView.svelte';
  import * as Values from '#lib/code/Values.ts';
  import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import SourceLink from '#lib/figures/SourceLink.svelte';
  import type { Run } from '#lib/run/Run.ts';
  import BinarySearch from './BinarySearch.svelte';
  import { locate, steps } from './Steps.ts';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly run: Run;
    /** Opens the time machine at an event. */
    readonly onVisit: (event: number) => void;
  }

  const { atlas, run, onVisit }: Props = $props();

  const lab = getLab();
  const numbers = new Intl.NumberFormat('en-US');
  const maxValues = 2;
  const maxColumns = 82;

  const stops = $derived(
    steps.flatMap((step) => {
      const stop = locate(atlas, run, step);

      return stop === undefined ? [] : [{ step, stop }];
    })
  );

  const latestValuesThatFit = (
    source: FunctionSource,
    focus: number,
    notes: ReadonlyArray<Values.Note>
  ): ReadonlyMap<number, string> =>
    new Map(
      [...Map.groupBy(notes, ({ line }) => line)].flatMap(([line, found]) => {
        const text = [...new Set(found.slice(-maxValues).map((note) => note.text))].join(', ');
        const code = (source.lines[line - 1] ?? '').replaceAll('\t', '    ');

        return line === focus || code.length + text.length < maxColumns ? [[line, text]] : [];
      })
    );
</script>

<ol class="journey">
  {#each stops as { step, stop } (step.title)}
    {const startedAt = $derived(run.trace.frames.start[stop.frame] ?? 0)}
    <li class="stop">
      <div class="text">
        <h3 class="text-[1.625rem] leading-tight font-extrabold">{step.title}</h3>
        <p class="mt-2.5 text-[1.0625rem] leading-relaxed">{step.text}</p>
        <button
          type="button"
          class="tabular text-label text-muted decoration-rule hover:text-ink hover:decoration-ink mt-3 text-left underline underline-offset-4"
          onclick={() => onVisit(startedAt)}
        >
          Event {numbers.format(startedAt)} of {numbers.format(run.trace.eventCount)}
        </button>
      </div>
      <div class="code">
        {const source = $derived(await lab.functionSource(stop.functionIndex))}
        <figure class="rounded-control border-rule bg-paper overflow-hidden border">
          <figcaption class="border-rule bg-ground border-b px-4 pt-2 pb-1.5">
            <SourceLink
              {source}
              line={step.line}
            />
          </figcaption>
          <CodeView
            {source}
            runs={[Explain.frameHits(atlas, run.trace, stop.frame)]}
            range={{ from: step.line - step.before, to: step.line + step.after }}
            focus={{ from: step.line, to: step.line }}
            values={latestValuesThatFit(
              source,
              step.line,
              Values.notesOf(atlas, run.trace, source, stop.frame)
            )}
          />
          {#if step.functionName === '_bt_binsrch'}
            <div class="border-rule border-t px-4 py-4">
              <BinarySearch
                {atlas}
                {run}
                {source}
              />
            </div>
          {/if}
        </figure>
      </div>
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
    padding: 0 0 3.5rem 2.5rem;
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

  .code {
    min-width: 0;
  }

  @media (width >= 64rem) {
    .stop {
      grid-template-columns: 18.5rem 1fr;
      gap: 2.5rem;
      padding-left: 3.5rem;
    }
  }
</style>
