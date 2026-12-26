<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import { onMount, untrack } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import SourceDialog from '#lib/code/SourceDialog.svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import { highlightsOf, markersOf, type Highlight } from '#lib/debugger/Highlights.ts';
  import IndexRange from '#lib/debugger/IndexRange.svelte';
  import { searchPositions } from '#lib/debugger/IndexSearch.ts';
  import { count, plural } from '#lib/figures/Format.ts';
  import * as Call from '#lib/journey/Call.ts';
  import * as Functions from '#lib/map/Functions.ts';
  import type { Run } from '#lib/run/Run.ts';
  import type { Example } from './Example.svelte.ts';
  import Lines from './Lines.svelte';
  import Timeline from './Timeline.svelte';

  const {
    run,
    example,
    isLookup,
    entry,
  }: {
    readonly entry: number | undefined;
    readonly run: Run;
    readonly example: Example;
    readonly isLookup: boolean;
  } = $props();

  const narrow = new MediaQuery('width < 820px');
  const atlas = $derived(example.atlas);
  const trace = $derived(run.trace);
  const frames = $derived(trace.frames);
  const last = $derived(trace.eventCount - 1);
  const landmarks = $derived(markersOf(atlas, run));
  let highlights = $state.raw<readonly Highlight[]>();
  const markers = $derived(highlights ?? landmarks);
  const at = untrack(() => entry);
  let container = $state.raw<HTMLElement>();
  let event = $state(at ?? untrack(() => landmarks[0]?.event ?? 0));
  let touched = at !== undefined;
  let playing = $state(false);
  let mode = $state<'stops' | 'call' | 'events'>(at === undefined ? 'stops' : 'call');
  let expanded = $state(false);
  let finding = $state(false);
  let search = $state('');
  let attempts = $state(0);
  let unavailable = $state(false);

  onMount(() => {
    if (at !== undefined && narrow.current)
      container?.scrollIntoView({ block: 'start', behavior: 'instant' });
  });

  const frame = $derived(trace.frameOf[event] ?? 0);
  const id = $derived(frames.functionIndex[frame] ?? 0);
  const name = $derived(Atlas.nameOf(atlas, id));
  const file = $derived(Atlas.pathOf(atlas, id).split('/').at(-1));
  const parent = $derived(frames.parent[frame] ?? -1);
  const index = $derived(markers.findLastIndex((marker) => marker.event <= event));
  const highlight = $derived(highlights?.find((item) => item.event === event));
  const landmark = $derived(landmarks.find((item) => item.event === event));

  let call = $state.raw<Call.Call>();
  const loaded = $derived(call?.frame === frame ? call : undefined);
  const moment = $derived(loaded && Call.momentAt(loaded, event));
  const exact = $derived(loaded?.steps.some((s) => s.event === event));
  const searches = $derived(loaded ? searchPositions(atlas, run, loaded) : []);
  const searchAt = $derived(searches.findLastIndex((position) => position.event <= event));
  const searchPosition = $derived(searches[searchAt]);
  const note = $derived(loaded?.notes.find((n) => n.event === event)?.text);

  const value = $derived(
    highlight?.value ?? note ?? (loaded?.end === event ? loaded.returned : undefined)
  );

  $effect(() => {
    if (!isLookup) return;
    let active = true;
    void highlightsOf(example.lab, atlas, run).then(
      (list) => {
        if (!active) return;
        highlights = list;

        if (!touched) event = list[2]?.event ?? 0;
      },
      () => {
        if (active) highlights = undefined;
      }
    );

    return () => {
      active = false;
    };
  });

  $effect(() => {
    void attempts;
    const target = frame;
    const record = trace;
    const source = atlas;
    unavailable = false;
    let active = true;
    void example.lab.functionSource(id).then(
      (found) => {
        if (active) call = Call.read(source, record, found, target);
      },
      () => {
        if (active) {
          unavailable = true;
          playing = false;
        }
      }
    );

    return () => {
      active = false;
    };
  });

  function seek(wanted: number, play = false) {
    touched = true;
    playing = play;
    event = Math.min(last, Math.max(0, wanted));
  }

  const positions = $derived.by(() => {
    if (mode === 'call' && loaded) {
      const values = new Set(loaded.notes.map((item) => item.event));

      return loaded.steps.filter(
        (step, i, steps) =>
          step.line !== steps[i - 1]?.line || values.has(step.event) || step.event === loaded.end
      );
    }

    if (mode === 'stops') return markers;

    return [];
  });

  const delays = { stops: 8200, call: 1450, events: 850 };
  const first = $derived(positions[0]?.event ?? 0);
  const end = $derived(positions.at(-1)?.event ?? last);

  const next = $derived(
    positions.length === 0
      ? Math.min(last, event + 1)
      : (positions.find((step) => step.event > event)?.event ?? event)
  );

  const prev = $derived(
    positions.length === 0
      ? Math.max(0, event - 1)
      : (positions.findLast((step) => step.event < event)?.event ?? event)
  );

  const calls = $derived.by(() => {
    if (mode !== 'call') return [];
    const others = [];

    for (let i = 0; i < frames.count; i += 1) {
      if (frames.functionIndex[i] === id) others.push(i);
    }

    return others;
  });

  const callNumber = $derived(calls.indexOf(frame));

  function changeMode(value: string) {
    playing = false;

    if (value === 'events' || value === 'call' || value === 'stops') mode = value;
  }

  const toggle = () => {
    if (playing) {
      playing = false;

      return;
    }

    if (event >= end || (!touched && mode === 'stops')) seek(first, true);
    else {
      touched = true;
      playing = true;
    }
  };

  $effect(() => {
    if (!playing || !loaded) return;

    if (event >= end || next === event) {
      playing = false;

      return;
    }

    const wanted = next;
    const timer = setTimeout(() => seek(wanted, true), delays[mode]);

    return () => clearTimeout(timer);
  });

  const functions = $derived.by(() => {
    if (!finding) return [];
    const first = new Map<number, number>();

    for (let i = 0; i < frames.count; i += 1) {
      const index = frames.functionIndex[i] ?? 0;
      const canonical = Functions.of(atlas).copiesOf(index)[0] ?? index;

      if (!first.has(canonical)) first.set(canonical, frames.start[i] ?? 0);
    }

    return Array.from(first, ([fn, at]) => ({
      fn,
      at,
      label: Atlas.nameOf(atlas, fn),
      calls: Functions.callsOf(atlas, trace, fn),
    }));
  });

  const results = $derived(
    functions.filter((item) => item.label.toLowerCase().includes(search.toLowerCase()))
  );

  const follow = (element: HTMLElement) => {
    let previous: Call.Call | undefined;
    $effect(() => {
      const target = element.querySelector('[data-line="' + moment?.line + '"]');

      if (!(target instanceof HTMLElement)) return;
      const top = target.offsetTop - element.scrollTop;
      const under = element.clientHeight - top - target.offsetHeight;
      const moved = previous !== loaded;
      const edge = Math.min(34, element.clientHeight * 0.14);

      if (moved || top < edge || under < edge) {
        const smooth =
          !moved &&
          Math.abs(top) < element.clientHeight * 1.5 &&
          !matchMedia('(prefers-reduced-motion: reduce)').matches;

        element.scrollTo({
          top: target.offsetTop - element.clientHeight * 0.4,
          behavior: smooth ? 'smooth' : 'instant',
        });
      }

      previous = loaded;
    });
  };

  const startInside = () => {
    changeMode('call');
    seek(event >= end ? first : event, true);
  };

  const describeStep = (line: number): string => {
    switch (line) {
      case 392:
        return 'If the two bounds have met, the search on this page is over. Otherwise Postgres checks another slot.';
      case 394:
        return 'Postgres picks the middle slot. Its number tells you where to look on the index page.';
      case 398:
        return 'Postgres compares the value it wants with the entry in the middle slot.';
      case 400:
        return 'Which half of the page can Postgres rule out? This comparison decides.';
      case 401:
        return 'Move the lower bound up. Postgres can skip everything up to and including the middle slot.';
      case 403:
        return 'Move the upper bound down to the middle. The remaining range is smaller.';
      default:
        return 'This function searches one sorted page of an index, narrowing the range with each check.';
    }
  };

  const full = () => {
    playing = false;
    expanded = true;
  };
</script>

<section
  class="replay"
  bind:this={container}
>
  <div class="tape">
    <div class="transport">
      <div class="keys">
        <button
          class="play"
          aria-label={playing ? 'Pause replay' : 'Play replay'}
          onclick={toggle}
        >
          <Icon
            name={playing ? 'pause' : 'play'}
            size={15}
          />
        </button>
        <button
          disabled={event === prev || (mode === 'call' && !loaded)}
          aria-label="Previous"
          onclick={() => seek(prev)}
        >
          <Icon
            name="back"
            size={16}
          />
        </button>
        <button
          disabled={event === next || (mode === 'call' && !loaded)}
          aria-label="Next"
          onclick={() => seek(next)}
        >
          <Icon
            name="next"
            size={16}
          />
        </button>
        <label>
          <select
            aria-label="Playback mode"
            value={mode}
            onchange={(e) => changeMode(e.currentTarget.value)}
          >
            {#if markers.length}<option value="stops">Highlights</option>{/if}
            <option value="call">This function</option>
            <option value="events">Every step</option>
          </select>
          <Icon
            name="down"
            size={13}
          />
        </label>
      </div>
      <div class="readout">
        <span>Step</span> <b>{count(event + 1)}</b> / {count(trace.eventCount)}
      </div>
      <div class="hint">
        {#if mode === 'call'}
          Staying in {name}() · Skipping nested calls
        {:else}
          {count(run.totals.calls)} calls · {count(run.totals.functions)} functions · Repeats
          condensed
        {/if}
      </div>
    </div>
    <Timeline
      {run}
      {atlas}
      {event}
      {seek}
    />
  </div>
  {#if trace.completeUntil < trace.eventCount || trace.gaps.size > 0}
    <p class="gap">Parts of this run didn’t fit in the recording. Only saved steps appear here.</p>
  {/if}

  <div class="inspect">
    <aside class={['nav', finding && 'finding']}>
      <div class="tabs">
        <button
          aria-pressed={!finding}
          onclick={() => (finding = false)}
        >
          Highlights
        </button>
        <button
          aria-pressed={finding}
          onclick={() => {
            finding = true;
            playing = false;
          }}
        >
          Functions
        </button>
      </div>
      {#if finding}
        <label class="search">
          <Icon
            name="search"
            size={16}
          /><input
            aria-label="Find a function"
            type="search"
            placeholder="Find a function"
            bind:value={search}
          />
        </label>
        <div class="functions">
          {#each results.slice(0, 200) as item (item.at)}
            <button
              title={item.label}
              aria-current={item.label === name ? 'step' : undefined}
              onclick={() => {
                seek(item.at);
                mode = 'call';
                if (narrow.current) finding = false;
              }}
            >
              <span>{item.label}</span><small>{count(item.calls)}</small>
            </button>
          {:else}
            <p>No recorded calls match.</p>
          {/each}
          {#if results.length > 200}<p>Showing the first 200. Type to narrow the list.</p>{/if}
        </div>
      {:else}
        <div class="markers">
          {#each markers as item, i (item.event)}
            <button
              aria-current={index === i ? 'step' : undefined}
              onclick={() => seek(item.event)}
            >
              <span>{String(i + 1).padStart(2, '0')}</span>{item.label}
            </button>
          {:else}
            <p>Use the slider to explore this recording.</p>
          {/each}
        </div>
        <label class="jump">
          <select
            aria-label="Jump to a highlight"
            value={index}
            onchange={(e) => seek(markers[Number(e.currentTarget.value)]?.event ?? 0)}
          >
            <option value={-1}>Jump to…</option>
            {#each markers as item, i (item.event)}
              <option value={i}>{item.label}</option>
            {/each}
          </select>
          <Icon
            name="down"
            size={13}
          />
        </label>
      {/if}
    </aside>
    <div class="source">
      <div class="filename">
        <div>
          <Icon
            name="code"
            size={17}
          /><strong>{file}</strong><span>/</span><span class="fn">{name}</span>
        </div>
        <button
          onclick={full}
          aria-label="Open full function"
        >
          <Icon
            name="expand"
            size={16}
          />
        </button>
      </div>
      {#if loaded && moment}
        {const offset = $derived((moment.line - loaded.source.detail.line) % 64)}
        <div
          class="listing"
          {@attach follow}
        >
          <Lines
            source={loaded.source}
            line={moment.line}
            before={offset + 12}
            after={76 - offset}
            values={moment.values}
          />
        </div>
      {:else if unavailable}
        <div class="loading">
          The code didn’t load. <button onclick={() => (attempts += 1)}>Try again</button>
        </div>
      {:else}
        <div class="loading">Opening {file}…</div>
      {/if}
      <div class="bottombar">
        {#if mode === 'call' && calls.length > 1}
          <div class="instances">
            <button
              disabled={callNumber <= 0}
              aria-label="Previous recorded call"
              onclick={() => seek(frames.start[calls[callNumber - 1] ?? 0] ?? 0)}
            >
              <Icon
                name="left"
                size={16}
              />
            </button>
            Recorded call {count(callNumber + 1)} of {count(calls.length)}
            <button
              disabled={callNumber >= calls.length - 1}
              aria-label="Next recorded call"
              onclick={() => seek(frames.start[calls[callNumber + 1] ?? 0] ?? 0)}
            >
              <Icon
                name="right"
                size={16}
              />
            </button>
          </div>
        {:else}
          <span>{exact ? 'Line' : 'Near line'} {moment?.line ?? '…'}</span>
        {/if}
        <span>{plural(Functions.callsOf(atlas, trace, id), 'call', 'calls')} in this run</span>
      </div>
    </div>

    <aside class="explanation">
      {#if searches[0] && searchPosition && moment && mode === 'call'}
        <h2>Searching the index</h2>
        <p>Check {searchAt + 1} of {searches.length} on this page</p>
        <div class="range">
          <IndexRange
            first={searches[0]}
            current={searchPosition}
          />
        </div>
        <p>{describeStep(moment.line)}</p>
        {#if value}<code>{value}</code>{/if}
        <button
          onclick={() => {
            changeMode('stops');
            seek(searches[0]?.event ?? event);
          }}
        >
          Back to highlights
        </button>
      {:else if highlight}
        <h2>{highlight.title}</h2>
        <p>{highlight.text}</p>
        <code>{highlight.value}</code>
        <p>{highlight.detail}</p>
        {#if mode !== 'call' && loaded && loaded.steps.length > 2}
          <button onclick={startInside}>
            <Icon
              name="play"
              size={14}
            />Step through this function
          </button>
        {/if}
      {:else}
        <h2>
          {landmark?.label ??
            (frames.start[frame] === event
              ? 'Enter a function'
              : frames.end[frame] === event
                ? 'Leave a function'
                : 'Inside a function')}
        </h2>
        {#if landmark}<p>{landmark.description}</p>{/if}
        {#if value}<code>{value}</code>{/if}
        {#if
          isLookup &&
          name === 'make_fn_arguments' &&
          moment?.line === 2023 &&
          note?.endsWith('is false') &&
          event !== highlights?.[2]?.event
        }
          <p>
            Now Postgres checks the number from your SQL. This time the two type codes match, so the
            number can stay as it is.
          </p>
        {:else if isLookup && name === 'make_fn_arguments' && moment?.line === 2056}
          <p>
            {note === 'i = 1'
              ? 'That finishes the ID on the left of the equals sign. Next comes the number you typed on the right.'
              : 'Postgres has now checked both sides of the comparison.'}
          </p>
        {:else if name === '_bt_binsrch'}
          <p>
            Postgres is looking for a key in a sorted page of the index. It keeps two bounds, low
            and high. Each time it checks the middle entry, it can narrow the range.
          </p>
        {:else if name === 'make_fn_arguments'}
          <p>
            Postgres checks the inputs one by one. The variable i tells you which input it’s
            checking. It starts at zero.
          </p>
        {:else if name === 'numeric_eq'}
          <p>This function checks whether two decimals are equal.</p>
        {:else if !landmark}
          <p>
            {name}()
            {frames.start[frame] === event
              ? 'starts here.'
              : frames.end[frame] === event
                ? 'finishes here.'
                : 'is running here.'}
          </p>
        {/if}
        {#if loaded && !exact}
          <p>
            This step has no line of its own. The highlight stays on the closest line recorded in
            this call.
          </p>
        {/if}
        {#if parent >= 0}
          <button onclick={() => seek(frames.start[parent] ?? 0)}>
            Called by {Atlas.nameOf(atlas, frames.functionIndex[parent] ?? 0)}() ↗
          </button>
        {/if}
        {#if (frames.end[frame] ?? 0) < last}
          <button onclick={() => seek((frames.end[frame] ?? event) + 1)}>
            Skip past this call
            <Icon
              name="arrow"
              size={14}
            />
          </button>
        {/if}
      {/if}
    </aside>
  </div>
</section>
{#if expanded}
  <SourceDialog
    {atlas}
    runs={[run]}
    functionIndex={id}
    line={moment?.line}
    onClose={() => (expanded = false)}
  />
{/if}

<style>
  .replay {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
  }
  .tape {
    padding: 10px 20px 11px;
    background: white;
    border-block: 1px solid var(--border);
  }
  .transport,
  .keys,
  .keys button,
  .filename,
  .filename > div,
  .filename button,
  .tabs,
  .bottombar,
  .search {
    display: flex;
    align-items: center;
  }
  .transport {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    gap: 14px;
    padding-bottom: 9px;
  }
  .keys {
    gap: 4px;
  }
  .keys button,
  .filename button {
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 6px;
    color: #565968;
  }
  button:disabled {
    opacity: 0.42;
  }
  .keys button:hover,
  .filename button:hover {
    background: #eeedf6;
  }
  .keys .play {
    color: #fff;
    background: var(--purple);
    border-radius: 50%;
    margin-right: 5px;
  }
  .keys .play:hover {
    background: #4b35b9;
  }
  label {
    display: flex;
    align-items: center;
    gap: 5px;
    position: relative;
  }
  select {
    appearance: none;
    padding: 6px 26px 6px 10px;
    font-size: 13px;
    font-weight: 550;
    cursor: pointer;
    background: #f6f6f9;
    border-radius: 6px;
    max-width: 100%;
  }
  label :global(svg) {
    position: absolute;
    right: 9px;
    pointer-events: none;
  }
  .readout {
    font: 13px var(--font-mono);
    color: #727483;
    white-space: nowrap;
  }
  .readout b {
    color: #1d2032;
    font-weight: 650;
  }
  .hint {
    overflow-wrap: anywhere;
    font-size: 12px;
    color: #717381;
    justify-self: end;
    text-align: right;
  }
  .inspect {
    flex: 1;
    display: grid;
    grid-template-columns: clamp(195px, 19%, 282px) minmax(0, 1fr) clamp(270px, 26%, 390px);
    min-height: 310px;
    overflow: hidden;
  }
  .nav,
  .source,
  .explanation {
    min-width: 0;
    min-height: 0;
    background: #fff;
  }
  .nav,
  .source {
    display: flex;
    flex-direction: column;
  }
  .nav {
    border-right: 1px solid var(--border);
    background: #fafafc;
  }
  .tabs {
    gap: 16px;
    border-bottom: 1px solid var(--border);
    padding: 0 16px;
    flex-shrink: 0;
  }
  .tabs button {
    height: 43px;
    position: relative;
    font-size: 13px;
    font-weight: 550;
    color: #686b7b;
  }
  .tabs button[aria-pressed='true'] {
    color: var(--purple);
    box-shadow: inset 0 -2px var(--purple);
  }
  .markers,
  .functions {
    overflow-y: auto;
    min-height: 0;
    padding: 9px;
  }
  .markers button,
  .functions button {
    display: flex;
    gap: 12px;
    padding: 10px 9px;
    width: 100%;
    border-radius: 5px;
    text-align: left;
    align-items: center;
    line-height: 1.26;
    font-size: 14px;
  }
  .markers button[aria-current],
  .functions button[aria-current] {
    background: #eae7ff;
    color: #4f34b4;
    font-weight: 600;
  }
  .markers button:not([aria-current]):hover,
  .functions button:not([aria-current]):hover {
    background: #efeff5;
  }
  .markers span {
    font: 11px var(--font-mono);
    color: #7d7e8d;
  }
  .markers button[aria-current] span {
    color: inherit;
  }
  .jump {
    display: none;
  }
  .functions button {
    justify-content: space-between;
    font: 12px var(--font-mono);
    padding: 7px 8px;
    gap: 6px;
  }
  .functions span,
  .fn {
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }
  .functions small {
    font-size: 11px;
    color: #6b6d7f;
  }
  .functions p,
  .markers p {
    font-size: 13px;
    padding: 8px;
    color: #6b6d7f;
  }
  .search {
    margin: 10px 10px 0;
  }
  .search input {
    padding: 7px 8px 7px 32px;
    width: 100%;
    border: 1px solid var(--border);
    background: white;
    border-radius: 6px;
  }
  .search :global(svg) {
    left: 10px;
    right: auto;
    color: #747587;
  }
  .source {
    min-height: 260px;
  }
  .filename,
  .bottombar {
    justify-content: space-between;
    padding: 0 16px;
    flex: none;
    gap: 10px;
  }
  .filename {
    height: 44px;
    background: white;
    border-bottom: 1px solid var(--border);
    font: 13px var(--font-mono);
  }
  .filename > div {
    gap: 10px;
    min-width: 0;
  }
  .filename strong,
  .filename :global(svg),
  .filename button {
    flex: none;
  }
  .filename span {
    color: #777a89;
  }
  .filename button {
    margin-right: -8px;
  }
  .listing,
  .loading {
    flex: 1;
    overflow-anchor: none;
    min-height: 0;
    overflow: auto;
    position: relative;
    padding: 14px 0;
    --code-font: clamp(13px, 1.08vw, 16px);
    --code-spacing: 1.78;
  }
  .loading {
    padding: 20px;
  }
  .loading button {
    text-decoration: underline;
  }
  .instances {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .instances button {
    min-height: 30px;
    min-width: 28px;
    display: grid;
    place-items: center;
    color: var(--purple);
  }
  .bottombar {
    border-top: 1px solid var(--border);
    font: 12px var(--font-mono);
    color: #707381;
    height: 34px;
  }
  .explanation {
    border-left: 1px solid var(--border);
    padding: clamp(18px, 1.7vw, 32px);
    overflow: auto;
    overflow-wrap: anywhere;
  }
  .range {
    --accent: #7256d9;
    --cursor: #1c1749;
    --cursor-rim: #fff;
    --remaining-bg: #e9e7f5;
    padding: 4px 0;
  }
  .explanation h2 {
    font-size: clamp(19px, 1.55vw, 25px);
    font-weight: 620;
    letter-spacing: -0.043em;
    line-height: 1.16;
    margin-bottom: 12px;
  }
  .explanation p {
    font: 400 16px/1.48 var(--font-sans);
    color: #505363;
  }
  .explanation code {
    display: inline-block;
    padding: 6px 9px;
    background: #e6f4ee;
    color: #085e48;
    font-weight: 600;
    font-size: 13px;
    margin: 12px 0;
    border-radius: 4px;
  }
  .explanation button {
    color: var(--purple);
    display: flex;
    gap: 4px;
    align-items: center;
    margin-top: 12px;
    text-align: left;
    max-width: 100%;
    overflow-wrap: anywhere;
    font-weight: 500;
    min-height: 30px;
  }
  .gap {
    padding: 6px 16px;
    background: #fff4d9;
    font-size: 13px;
  }
  @media (width < 1080px) {
    .transport {
      grid-template-columns: auto auto 1fr;
    }
    .inspect {
      grid-template-columns: 180px minmax(0, 1fr) 245px;
    }
    .explanation p {
      font-size: 14px;
    }
    .markers button {
      font-size: 13px;
      gap: 8px;
    }
  }
  @media (width < 820px) {
    .replay {
      flex: none;
    }
    .inspect {
      display: flex;
      flex-direction: column;
      overflow: visible;
    }
    .tape {
      padding: 9px 14px 11px;
    }
    .hint,
    .readout span {
      display: none;
    }
    .keys select {
      max-width: 130px;
    }
    .transport {
      display: flex;
      justify-content: space-between;
      gap: 6px;
      padding-bottom: 6px;
    }
    .keys {
      gap: 2px;
    }
    .keys button {
      width: 35px;
      height: 35px;
    }
    .keys .play {
      margin-right: 1px;
    }
    select {
      font-size: 12px;
      padding: 9px 22px 9px 6px;
    }
    .readout {
      text-align: right;
      white-space: normal;
      font-size: 11px;
    }
    .nav {
      display: grid;
      grid-template-columns: auto 1fr;
      align-items: center;
      border-bottom: 1px solid var(--border);
      border-right: none;
      padding-right: 10px;
    }
    .tabs {
      border: none;
      gap: 10px;
      padding: 0 12px;
    }
    .tabs button {
      font-size: 12px;
    }
    .jump {
      display: flex;
      min-width: 0;
      justify-content: flex-end;
    }
    .jump select {
      background: #eeebff;
      color: #48309c;
    }
    .markers {
      display: none;
    }
    .functions {
      grid-column: 1/-1;
      max-height: 210px;
    }
    .search {
      margin: 6px 0;
      min-width: 0;
    }
    .search input {
      font-size: 16px;
      padding-block: 4px;
    }
    .source {
      min-height: 0;
    }
    .filename {
      font-size: 11px;
      height: 39px;
      padding: 0 12px;
    }
    .filename > div {
      gap: 5px;
    }
    .listing,
    .loading {
      flex: 0 0 165px;
      --code-font: 12px;
      --code-spacing: 1.57;
    }
    .bottombar {
      height: 30px;
      padding: 0 10px;
      font-size: 11px;
    }
    .instances {
      gap: 0;
    }
    .instances button {
      min-width: 22px;
    }
    .explanation {
      border-left: none;
      border-top: 1px solid var(--border);
      padding: 17px 18px 22px;
    }
    .explanation p {
      font-size: 16px;
    }
    .explanation h2 {
      margin-bottom: 8px;
    }
    .explanation code {
      margin: 8px 0;
    }
  }
  @media (width < 370px) {
    .keys select {
      width: 105px;
      max-width: 105px;
    }
    .tape {
      padding: 9px 10px 11px;
    }
    .readout {
      text-align: right;
      white-space: normal;
      overflow-wrap: anywhere;
    }
    .bottombar:has(.instances) > span {
      display: none;
    }
    .keys button {
      width: 30px;
      flex-shrink: 0;
    }
    .readout {
      font-size: 10px;
    }
    .tabs {
      gap: 6px;
      padding: 0 7px;
    }
  }
</style>
