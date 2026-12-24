<!-- @component Steps through a run event by event, forwards and back, with the calls and values of each moment. -->
<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import { MediaQuery } from 'svelte/reactivity';
  import CodeView from '#lib/code/CodeView.svelte';
  import type { Range } from '#lib/code/Paint.ts';
  import SourceDialog from '#lib/code/SourceDialog.svelte';
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import SourceLink from '#lib/figures/SourceLink.svelte';
  import Scrubber from '#lib/hero/Scrubber.svelte';
  import * as Phases from '#lib/run/Phases.ts';
  import type { Run } from '#lib/run/Run.ts';
  import * as Call from './Call.ts';
  import CallChart from './CallChart.svelte';
  import CallStack from './CallStack.svelte';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly run: Run;
    readonly event: number;
    readonly onMove: (event: number) => void;
  }

  const { atlas, run, event, onMove }: Props = $props();

  const lab = getLab();
  const isWide = new MediaQuery('width >= 64rem');
  const trace = $derived(run.trace);
  const phases = $derived(Phases.phasesOf(atlas, run));
  const frame = $derived(trace.frameOf[event] ?? 0);

  let call = $state.raw<Call.Call>();
  let hasFailed = $state(false);
  let attempts = $state(0);
  let isWhole = $state(false);

  $effect(() => {
    const [wantedTrace, wantedFrame] = [trace, frame];

    void attempts;

    lab.functionSource(trace.frames.functionIndex[frame] ?? 0).then(
      (source) => {
        if (wantedTrace !== trace || wantedFrame !== frame) return;

        call = Call.read(atlas, trace, source, frame);
        hasFailed = false;
      },
      () => {
        if (wantedFrame === frame) hasFailed = true;
      }
    );
  });

  const moment = $derived(call === undefined ? undefined : Call.momentAt(call, event));

  const wholeRange = ({ source: { detail } }: Call.Call): Range => ({
    from: Math.max(1, detail.line - 1),
    to: detail.end,
  });

  const excerpt = { lines: 21, before: 4, stride: 5 };

  // WARNING: the excerpt moves on in strides, so that the code stands still for most steps.
  const excerptAround = (all: Range, line: number): Range => {
    if (all.to - all.from < excerpt.lines + excerpt.stride) return all;

    const strides = Math.floor((line - all.from) / excerpt.stride);
    const from = Math.max(all.from, all.from + strides * excerpt.stride - excerpt.before);

    return { from, to: Math.min(all.to, from + excerpt.lines - 1) };
  };

  const lastEvent = $derived(trace.eventCount - 1);

  const move = (by: number): void => onMove(Math.max(0, Math.min(lastEvent, event + by)));

  const afterThisCall = $derived.by(() => {
    const hasCaller = (trace.frames.parent[frame] ?? -1) !== -1;

    return Math.min(lastEvent, (trace.frames.end[frame] ?? event) + (hasCaller ? 1 : 0));
  });

  const follow = (container: HTMLElement) => {
    let followed: Call.Call | undefined;

    $effect(() => {
      const target = container.querySelector(`[data-line="${moment?.line}"]`);

      if (!(target instanceof HTMLElement)) return;

      const top = target.offsetTop - container.scrollTop;
      const margin = container.clientHeight / 6;

      const isInView =
        top >= margin && top + target.offsetHeight <= container.clientHeight - margin;

      if (followed !== call || !isInView) {
        container.scrollTop = target.offsetTop - container.clientHeight * 0.4;
      }

      followed = call;
    });
  };

  let isCodeAwaited = $state(false);

  // WARNING: the code of another call comes later, and where it goes depends on how much there is of it.
  const showWhenAwaited = (controls: HTMLElement) => {
    $effect(() => {
      if (!isCodeAwaited || moment === undefined || call?.frame !== frame) return;

      isCodeAwaited = false;

      const line = controls.parentElement?.querySelector(`[data-line="${moment.line}"]`);
      const place = line?.getBoundingClientRect();

      if (place !== undefined && (place.top < 0 || place.bottom > innerHeight)) {
        controls.scrollIntoView();
      }
    });
  };

  const onkeydown = (press: KeyboardEvent): void => {
    if (press.altKey || press.ctrlKey || press.metaKey) return;

    if (press.key === 'ArrowRight') move(1);
    else if (press.key === 'ArrowLeft') move(-1);
    else return;

    press.preventDefault();
  };
</script>

{#snippet code(shown: Call.Call, at: Call.Moment, range: Range)}
  <CodeView
    source={shown.source}
    runs={[shown.hits]}
    {range}
    focus={{ from: at.line, to: at.line }}
    values={at.values}
  />
{/snippet}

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
      clock={event / Math.max(1, lastEvent)}
      onSeek={(clock) => onMove(Math.round(clock * lastEvent))}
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
    {@attach showWhenAwaited}
  >
    <Button
      isDisabled={event === 0}
      onPress={() => move(-1)}
    >
      Back
    </Button>
    <Button
      isDisabled={event === lastEvent}
      onPress={() => move(1)}
    >
      Forward
    </Button>
    <Button
      isDisabled={event === afterThisCall}
      onPress={() => onMove(afterThisCall)}
    >
      Finish this call
    </Button>
    <p class="tabular ml-auto pt-0.5">
      <span class="max-sm:sr-only">Event</span>
      {Format.count(event + 1)} of {Format.count(trace.eventCount)}
    </p>
  </div>
  <div class="grid lg:grid-cols-[17rem_1fr]">
    <div class="min-w-0">
      {#if hasFailed}
        <p class="text-label px-5 py-3">
          The source of this function could not load.
          <button
            type="button"
            class="font-bold underline underline-offset-4"
            onclick={() => (attempts += 1)}
          >
            Try again
          </button>
        </p>
      {:else if call !== undefined && moment !== undefined}
        {const all = $derived(wholeRange(call))}
        {const around = $derived(excerptAround(all, moment.line))}
        <div class="border-rule border-b px-5 pt-2 pb-1.5">
          <SourceLink
            source={call.source}
            line={moment.line}
          />
        </div>
        {#if isWide.current}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div
            class="relative h-[27rem] overflow-y-auto -outline-offset-3"
            role="region"
            aria-label="Source of {call.source.detail.name}"
            tabindex="0"
            {@attach follow}
          >
            {@render code(call, moment, all)}
          </div>
        {:else}
          {@render code(call, moment, around)}
          {#if around !== all}
            <div class="px-5 pb-4">
              <Button onPress={() => (isWhole = true)}>Whole function</Button>
            </div>
          {/if}
        {/if}
      {:else}
        <div class="h-[29rem]"></div>
      {/if}
    </div>
    <div class="border-rule border-t lg:order-first lg:border-t-0 lg:border-r">
      <CallStack
        {atlas}
        {trace}
        {frame}
        isShort={!isWide.current}
        onMove={(at) => {
          isCodeAwaited = !isWide.current;
          onMove(at);
        }}
      />
    </div>
  </div>
</section>

<SourceDialog
  {atlas}
  runs={[run]}
  functionIndex={isWhole ? call?.source.functionIndex : undefined}
  line={moment?.line}
  onClose={() => (isWhole = false)}
/>
