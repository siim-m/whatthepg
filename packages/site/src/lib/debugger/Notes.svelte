<script lang="ts">
  import * as Atlas from '@whatthepg/trace/Atlas';
  import Icon from '#lib/controls/Icon.svelte';
  import IndexRange from '#lib/debugger/IndexRange.svelte';
  import { searchPositions } from '#lib/debugger/IndexSearch.ts';
  import { count, plural } from '#lib/figures/Format.ts';
  import { type Desk } from './Desk.svelte.ts';
  import type { Reel } from './Reel.svelte.ts';
  import { tourOf, type Tour } from './Tour.ts';

  const {
    reel,
    desk,
    explain,
  }: { readonly reel: Reel; readonly desk: Desk; readonly explain: () => void } = $props();

  const sheet = $derived(desk.sheet);
  const stop = $derived(reel.stop);

  const branch = $derived(
    sheet.branch?.values[reel.result.side].event === reel.event ? sheet.branch : undefined
  );

  const opposite = $derived(reel.result.side === 0 ? 1 : 0);
  const parent = $derived(Atlas.nameOf(reel.atlas, reel.frames.functionIndex[reel.parent] ?? 0));
  const points = $derived(reel.call ? searchPositions(reel.atlas, reel.result.run, reel.call) : []);
  const at = $derived(points.findLastIndex((p) => p.event <= reel.event));
  const current = $derived(points[at]);
  const countOnly = $derived(reel.missing !== undefined);

  const partial = $derived(
    reel.frames.isPartial[reel.frame] ||
      reel.trace.gaps.has(reel.frame) ||
      reel.event >= reel.trace.completeUntil
  );

  let other = $state.raw<Tour>();
  const paired = $derived(stop && other?.stops.find((item) => item.label === stop.label));

  const comparable = $derived(
    sheet.comparable &&
      !sheet.changed &&
      !sheet.sandbox &&
      !!stop?.value &&
      !!paired?.value &&
      stop.value !== paired.value
  );

  $effect(() => {
    const result = sheet.other;
    other = undefined;

    if (!result || !sheet.comparable) return;
    let active = true;
    void tourOf(reel.lab, reel.atlas, result, reel.scenario).then(
      (tour) => {
        if (active) other = tour;
      },
      () => {}
    );

    return () => {
      active = false;
    };
  });

  const openOpposite = () => {
    if (!sheet.other || !paired) return;

    if (stop) sheet.highlight = stop.label;
    desk.target = { result: sheet.other, event: paired.event };
    desk.select(opposite);
  };
</script>

<section
  class="callout"
  aria-label="What happened at this step"
>
  {#key reel.frame + '-' + (stop?.label ?? '')}
    <div class="callout-inner">
      {#if stop}
        <div class="head-row">
          <h2>{stop.title}</h2>
          <button
            class="square help-btn"
            title="How to read this recording"
            aria-label="How to read this recording"
            onclick={explain}
          >
            <Icon
              name="info"
              size={15}
            />
          </button>
        </div>
        <p class="body">{stop.text}{#if stop.detail}{' ' + stop.detail}{/if}</p>
        {#if stop.value}
          <div class="values">
            <div class="value active">
              <span class={['letter', reel.result.side === 1 && 'b']}>
                {desk.tag(reel.result.side)}
              </span><code>{stop.value}</code>
            </div>
            {#if comparable && sheet.other && paired}
              <button
                class="value alt"
                title="Switch to the other query at this step"
                disabled={desk.busy}
                onclick={openOpposite}
              >
                <span class={['letter', sheet.other.side === 1 && 'b']}>
                  {desk.tag(sheet.other.side)}
                </span><code>{paired.value}</code>
                <Icon
                  name="arrow"
                  size={13}
                />
              </button>
            {/if}
          </div>
        {/if}
      {:else if branch}
        <div class="head-row">
          <h2>This check went opposite ways.</h2>
          <button
            class="square help-btn"
            title="How to read this recording"
            aria-label="How to read this recording"
            onclick={explain}
          >
            <Icon
              name="info"
              size={15}
            />
          </button>
        </div>
        <p class="body">
          Both queries reached line {branch.line} and got opposite answers. Pick the other value to
          inspect its trace.
        </p>
        <div class="values">
          <div class="value active">
            <span class={['letter', reel.result.side === 1 && 'b']}>
              {desk.tag(reel.result.side)}
            </span><code>{branch.values[reel.result.side].text}</code>
          </div>
          <button
            class="value alt"
            title="Switch to the other query at this line"
            disabled={desk.busy}
            onclick={() => desk.jump(opposite, branch)}
          >
            <span class={['letter', opposite === 1 && 'b']}>{desk.tag(opposite)}</span><code>
              {branch.values[opposite].text}
            </code>
            <Icon
              name="arrow"
              size={13}
            />
          </button>
        </div>
      {:else if countOnly}
        <div class="head-row">
          <h2>Only the call count survived.</h2>
          <button
            class="quiet"
            onclick={() => reel.seek(reel.event)}
          >
            Back to event {count(reel.event + 1)}
          </button>
        </div>
        <p class="body">
          Postgres called <code>{reel.name}</code> {count(reel.entry?.count ?? 0)} times, but no
          individual call was stored in the buffer.
        </p>
      {:else if current}
        <div class="head-row">
          <h2>Which half still fits?</h2>
          <button
            class="square help-btn"
            title="How to read this recording"
            aria-label="How to read this recording"
            onclick={explain}
          >
            <Icon
              name="info"
              size={15}
            />
          </button>
        </div>
        <p class="body">
          Postgres checks the middle key on this index page to rule out half the remaining slots.
        </p>
      {:else}
        <div class="head-row">
          <h2 class="fn-name">{reel.name}</h2>
          {#if reel.value}<code class="inline-val">{reel.value}</code>{/if}
          <span class="spacer"></span>
          <button
            class="square help-btn"
            title="How to read this recording"
            aria-label="How to read this recording"
            onclick={explain}
          >
            <Icon
              name="info"
              size={15}
            />
          </button>
        </div>
        <p class="body">
          {#if partial}
            Some of this call is missing because the recorder filled its buffer.
          {:else if reel.event === reel.frames.start[reel.frame]}
            Entered <code>{reel.name}</code>. Use Next line below to step through this call.
          {:else if reel.event === reel.call?.end}
            This call ended here.
          {:else if !reel.exact}
            Staying on the last matched source line in {reel.file}.
          {:else}
            Line {reel.moment?.line} in {reel.file}.
          {/if}
        </p>
        <div class="meta-row">
          <span>{plural(reel.entry?.count ?? 0, 'call', 'calls')} total</span>
          {#if reel.instances.length > 1}
            <div class="mini-pager">
              <button
                class="square"
                aria-label="Previous call"
                disabled={reel.index <= 0}
                onclick={() => reel.enter(reel.instances[reel.index - 1])}
              >
                <Icon
                  name="left"
                  size={14}
                />
              </button>
              <span>Call {reel.index + 1} / {count(reel.instances.length)}</span>
              <button
                class="square"
                aria-label="Next call"
                disabled={reel.index === reel.instances.length - 1}
                onclick={() => reel.enter(reel.instances[reel.index + 1])}
              >
                <Icon
                  name="right"
                  size={14}
                />
              </button>
            </div>
          {/if}
          {#if reel.parent >= 0}
            <button
              class="caller"
              title="Jump to the calling function"
              onclick={() => reel.enter(reel.parent)}
            >
              Called by <code>{parent}</code>
            </button>
          {/if}
        </div>
      {/if}

      {#if points[0] && current}
        <div class="search">
          <IndexRange
            first={points[0]}
            {current}
          />
          <div class="mini-pager">
            <button
              class="square"
              aria-label="Previous index comparison"
              disabled={at <= 0}
              onclick={() => reel.seek(points[at - 1]?.event)}
            >
              <Icon
                name="left"
                size={14}
              />
            </button>
            <span>Slot {current.mid} · {at + 1} / {points.length}</span>
            <button
              class="square"
              aria-label="Next index comparison"
              disabled={at === points.length - 1}
              onclick={() => reel.seek(points[at + 1]?.event)}
            >
              <Icon
                name="right"
                size={14}
              />
            </button>
          </div>
        </div>
      {/if}
    </div>
  {/key}
</section>

<style>
  .callout {
    background: #141920;
    border-bottom: 1px solid var(--rule);
    padding: 13px 18px;
    flex: none;
  }
  .callout-inner {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .head-row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }
  h2 {
    font-size: 16.5px;
    font-weight: 630;
    letter-spacing: -0.35px;
    line-height: 1.25;
    color: var(--ink);
  }
  .fn-name {
    font: 600 14px var(--mono);
    letter-spacing: -0.2px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .inline-val {
    font: 550 12.5px var(--mono);
    color: var(--gold);
    background: #ffd18114;
    padding: 2px 7px;
    border-radius: 5px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .help-btn {
    margin-left: auto;
    color: var(--soft);
    flex: none;
  }
  .body {
    font-size: 14px;
    line-height: 1.48;
    color: var(--muted);
    max-width: 82ch;
  }
  .body code {
    color: var(--ink);
    font-size: 0.92em;
  }
  .values {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 2px;
  }
  .value {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-height: 30px;
    padding: 2px 10px 2px 5px;
    border-radius: 6px;
    font: 550 12.5px/1.3 var(--mono);
    letter-spacing: -0.25px;
    border: 1px solid var(--hair);
    background: var(--base);
  }
  .value.active {
    color: var(--gold);
    border-color: #ffd18344;
  }
  .value.alt {
    color: var(--muted);
  }
  .value.alt:hover:enabled {
    color: var(--ink);
    border-color: var(--accent);
    background: var(--raised);
  }
  .meta-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 14px;
    font-size: 12.5px;
    color: var(--soft);
  }
  .mini-pager {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    background: var(--raised);
    border-radius: 5px;
    padding: 0 4px;
    color: var(--ink);
    font-size: 12px;
  }
  .mini-pager .square {
    width: 24px;
    height: 24px;
    min-height: 24px;
  }
  .caller {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: var(--soft);
    font-size: 12.5px;
  }
  .caller code {
    color: var(--muted);
    font-size: 12px;
  }
  .caller:hover code {
    color: var(--accent);
  }
  .search {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 4px;
  }
  @media (max-width: 860px) {
    .callout {
      padding: 12px 14px;
    }
    h2 {
      font-size: 15.5px;
    }
    .body {
      font-size: 13.5px;
    }
  }
</style>
