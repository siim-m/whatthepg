<!-- @component Steps through a run event by event, forwards and back, with the calls and values of each moment. -->
<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import * as Explain from '@wyq/trace/Explain';
  import CodeView from '#lib/code/CodeView.svelte';
  import * as Values from '#lib/code/Values.ts';
  import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import SourceLink from '#lib/figures/SourceLink.svelte';
  import Scrubber from '#lib/hero/Scrubber.svelte';
  import * as Phases from '#lib/run/Phases.ts';
  import type { Run } from '#lib/run/Run.ts';
  import CallChart from './CallChart.svelte';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly run: Run;
    readonly event: number;
    readonly onMove: (event: number) => void;
  }

  const { atlas, run, event, onMove }: Props = $props();

  const lab = getLab();
  const numbers = new Intl.NumberFormat('en-US');
  const trace = $derived(run.trace);
  const phases = $derived(Phases.phasesOf(atlas, run));
  const frame = $derived(trace.frameOf[event] ?? 0);
  const functionIndex = $derived(trace.frames.functionIndex[frame] ?? 0);

  let source = $state.raw<FunctionSource>();

  $effect(() => {
    const wanted = functionIndex;

    void lab.functionSource(wanted).then((found) => {
      if (wanted === functionIndex) source = found;
    });
  });

  const stack = $derived.by(() => {
    const frames: Array<number> = [];

    for (let at = frame; at !== -1; at = trace.frames.parent[at] ?? -1) frames.push(at);

    return frames;
  });

  const moment = $derived.by(() => {
    if (source === undefined || source.functionIndex !== functionIndex) return undefined;

    const hits = new Map<number, number>();
    let latest = 0;

    for (const own of Explain.ownEvents(atlas, trace, frame)) {
      if (own.event > event) break;

      hits.set(own.site, (hits.get(own.site) ?? 0) + 1);
      latest = own.site;
    }

    const { detail } = source;

    const line =
      [...detail.values, ...detail.comparisons].find(({ site }) => site === latest)?.line ??
      detail.regions.find(([, , , , , count]) => count.length === 1 && count[0] === latest)?.[1] ??
      detail.line;

    const values = new Map<number, string>();

    for (const note of Values.notesOf(atlas, trace, source, frame, event)) {
      values.set(note.line, note.text);
    }

    return { hits: (region: number) => hits.get(region) ?? 0, line, values };
  });

  const move = (by: number): void =>
    onMove(Math.max(0, Math.min(trace.eventCount - 1, event + by)));

  const nextFrameStart = (from: number): number => {
    const caller = trace.frames.parent[from] ?? -1;

    return Math.min(
      trace.eventCount - 1,
      (trace.frames.end[from] ?? event) + (caller === -1 ? 0 : 1)
    );
  };

  const follow = (container: HTMLElement) => {
    $effect(() => {
      const line = moment?.line;
      const target = container.querySelector(`[data-line="${line}"]`);

      if (target instanceof HTMLElement) {
        container.scrollTo({ top: target.offsetTop - container.clientHeight / 2 });
      }
    });
  };

  const onkeydown = (press: KeyboardEvent): void => {
    if (press.key === 'ArrowRight') move(1);
    else if (press.key === 'ArrowLeft') move(-1);
    else return;

    press.preventDefault();
  };
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<section
  class="rounded-sign border-ink overflow-hidden border-2"
  aria-label="Time machine"
  tabindex="0"
  {onkeydown}
>
  <div class="px-5 pt-6">
    <Scrubber
      {phases}
      events={trace.eventCount}
      clock={event / Math.max(1, trace.eventCount - 1)}
      onSeek={(clock) => onMove(Math.round(clock * (trace.eventCount - 1)))}
    />
  </div>
  <CallChart
    {atlas}
    {run}
    {event}
    {onMove}
  />
  <div
    class="border-rule bg-ground text-label flex flex-wrap items-center gap-2 border-y px-5 py-2.5"
  >
    <button
      type="button"
      class="step"
      onclick={() => move(-1)}
    >
      Back
    </button>
    <button
      type="button"
      class="step"
      onclick={() => move(1)}
    >
      Forward
    </button>
    <button
      type="button"
      class="step"
      onclick={() => onMove(nextFrameStart(frame))}
    >
      Finish this call
    </button>
    <p class="tabular ml-auto pt-0.5">
      Event {numbers.format(event)} of {numbers.format(trace.eventCount)}
    </p>
  </div>
  <div class="grid lg:grid-cols-[17rem_1fr]">
    <ol
      class="border-rule flex max-h-32 flex-col-reverse overflow-y-auto border-b px-5 py-3 lg:max-h-[30rem] lg:border-r lg:border-b-0"
      aria-label="Calls in progress, the current one last"
    >
      {#each stack as at (at)}
        <li>
          <button
            type="button"
            class={[
              'block w-full truncate py-0.5 text-left font-mono text-[0.8125rem] hover:underline',
              at === frame ? 'font-bold' : 'text-muted',
            ]}
            onclick={() => onMove(trace.frames.start[at] ?? 0)}
          >
            {Atlas.nameOf(atlas, trace.frames.functionIndex[at] ?? 0)}
          </button>
        </li>
      {/each}
    </ol>
    <div class="min-w-0">
      <div class="border-rule border-b px-5 pt-2 pb-1.5">
        {#if source !== undefined}
          <SourceLink
            {source}
            line={moment?.line ?? source.detail.line}
          />
        {/if}
      </div>
      <div
        class="relative h-[27rem] overflow-y-auto"
        {@attach follow}
      >
        {#if source !== undefined && moment !== undefined}
          <CodeView
            {source}
            runs={[moment.hits]}
            range={{ from: source.detail.line - 1, to: source.detail.end }}
            focus={{ from: moment.line, to: moment.line }}
            values={moment.values}
          />
        {/if}
      </div>
    </div>
  </div>
</section>

<style>
  .step {
    min-height: 2.5rem;
    padding: 0.125rem 1rem 0;
    border: 2px solid var(--color-ink);
    border-radius: var(--radius-control);
    background: var(--color-paper);
    font-weight: 700;
  }

  .step:hover {
    background: var(--color-ink);
    color: var(--color-paper);
  }
</style>
