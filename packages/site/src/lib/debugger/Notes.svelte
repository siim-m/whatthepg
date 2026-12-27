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

  const values = $derived(reel.call?.notes.filter((n) => n.event <= reel.event).slice(-5) ?? []);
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
</script>

<aside aria-label="What happened at this step">
  <div class="toolbar">
    <strong>{stop ? 'What happened' : 'This function'}</strong>
    <span class="spacer"></span>
    <button
      class="square"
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
  {#key reel.frame + '-' + (stop?.label ?? '')}
    <div class="description">
      {#if stop}
        <h2>{stop.title}</h2>
        <p>{stop.text}</p>
        {#if stop.value}
          <div class="values">
            <div class="value">
              <span class={['letter', reel.result.side === 1 && 'b']}>
                {desk.tag(reel.result.side)}
              </span><code>{stop.value}</code>
            </div>
            {#if comparable && sheet.other && paired}
              <button
                class="value alt"
                title="Open the other recording"
                disabled={desk.busy}
                onclick={() => {
                  if (desk.names && sheet.other && paired)
                    desk.target = { result: sheet.other, event: paired.event };
                  desk.select(opposite);
                }}
              >
                <span class={['letter', sheet.other.side === 1 && 'b']}>
                  {desk.tag(sheet.other.side)}
                </span><code>{paired.value}</code><Icon
                  name="arrow"
                  size={14}
                />
              </button>
            {/if}
          </div>
        {/if}
        {#if stop.detail}<p>{stop.detail}</p>{/if}
      {:else if branch}
        <h2>This test changed.</h2>
        <p>
          Both recordings reached this comparison on line {branch.line}. The numbers on either side
          of the test came from that run.
        </p>
        <div class="values">
          <div class="value">
            <span class={['letter', reel.result.side === 1 && 'b']}>
              {desk.tag(reel.result.side)}
            </span><code>{branch.values[reel.result.side].text}</code>
          </div>
          <button
            class="value alt"
            title="Open the other recording"
            disabled={desk.busy}
            onclick={() => desk.jump(opposite, branch)}
          >
            <span class={['letter', opposite === 1 && 'b']}>{desk.tag(opposite)}</span><code>
              {branch.values[opposite].text}
            </code><Icon
              name="arrow"
              size={14}
            />
          </button>
        </div>
        <p>
          This shows where the runs went different ways. A later difference can be a consequence of
          an earlier choice.
        </p>
      {:else if countOnly}
        <h2>Only the count survived.</h2>
        <p>
          Postgres called this function {count(reel.entry?.count ?? 0)} times. The log doesn’t have
          a call to replay. You can still read its source.
        </p>
        <button
          class="quiet"
          onclick={() => reel.seek(reel.event)}
        >
          Back to event {count(reel.event + 1)}
        </button>
      {:else if current}
        <h2>Which half still fits?</h2>
        <p>
          Postgres compares a key in the middle of the remaining entries. The answer lets it rule
          out one side of the list.
        </p>
      {:else}
        <h2 class="name">{reel.name}</h2>
        {#if reel.value}<code class="single">{reel.value}</code>{/if}
        {#if partial}
          <p>
            Some of this call is missing. The recorder ran out of space, so only the available steps
            are shown.
          </p>
        {:else if reel.event === reel.frames.start[reel.frame]}
          <p>
            Postgres just entered this function. Choose Next line to follow the recorded steps here,
            skipping the calls it makes.
          </p>
        {:else if reel.event === reel.call?.end}
          <p>This call ended here. Go back a line or follow the function that called it.</p>
        {:else if !reel.exact}
          <p>
            This event doesn’t identify a new source line. The code stays on the last location the
            recorder could match.
          </p>
        {:else}
          <p>
            Line {reel.moment?.line} in {reel.file}. The values beside the code are the latest ones
            recorded in this call up to now.
          </p>
        {/if}
        {#if values.length > 0}
          <div class="recent">
            <strong>Last recorded values</strong>
            {#each values as value (value.event)}
              <button onclick={() => reel.seek(value.event)}>
                <span>{value.line}</span>{value.text}
              </button>
            {/each}
          </div>
        {/if}
      {/if}
      {#if points[0] && current}
        <div class="search">
          <IndexRange
            first={points[0]}
            {current}
          />
          <div class="positions">
            <button
              class="square"
              aria-label="Previous index comparison"
              disabled={at <= 0}
              onclick={() => reel.seek(points[at - 1]?.event)}
            >
              <Icon name="left" />
            </button>
            <span>Slot {current.mid} · {at + 1} / {points.length}</span>
            <button
              class="square"
              aria-label="Next index comparison"
              disabled={at === points.length - 1}
              onclick={() => reel.seek(points[at + 1]?.event)}
            >
              <Icon name="right" />
            </button>
          </div>
        </div>
      {/if}
      {#if !stop && !countOnly}
        <div class="calls">
          <p>{plural(reel.entry?.count ?? 0, 'call', 'calls')} in total</p>
          {#if reel.instances.length > 1}
            <div class="positions">
              <button
                class="square"
                aria-label="Previous call"
                disabled={reel.index <= 0}
                onclick={() => reel.enter(reel.instances[reel.index - 1])}
              >
                <Icon name="left" />
              </button>
              <span>Recorded {reel.index + 1} / {count(reel.instances.length)}</span>
              <button
                class="square"
                aria-label="Next call"
                disabled={reel.index === reel.instances.length - 1}
                onclick={() => reel.enter(reel.instances[reel.index + 1])}
              >
                <Icon name="right" />
              </button>
            </div>
          {/if}
          {#if reel.parent >= 0}
            <button
              class="parent"
              title="Jump to the calling function"
              onclick={() => reel.enter(reel.parent)}
            >
              Called by <code>{parent}</code>
            </button>
          {/if}
        </div>
      {/if}
    </div>
  {/key}
</aside>

<style>
  aside {
    display: flex;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
    border-left: 1px solid var(--rule);
    background: #151a20;
  }
  .toolbar {
    padding-inline: 19px 10px;
    flex-shrink: 0;
  }
  .toolbar strong {
    font-size: 13.5px;
    font-weight: 610;
  }
  .description {
    overflow: auto;
    overscroll-behavior: contain;
    padding: clamp(15px, 1.3vw, 24px) clamp(17px, 1.4vw, 25px);
    animation: reveal 0.23s ease-out;
  }
  @keyframes reveal {
    from {
      opacity: 0.5;
      transform: translateY(3px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  h2 {
    font-size: clamp(18px, 1.35vw, 22px);
    font-weight: 630;
    letter-spacing: -0.55px;
    line-height: 1.2;
  }
  .name {
    font: 550 14px var(--mono);
    letter-spacing: -0.25px;
    overflow-wrap: anywhere;
  }
  p {
    font-size: clamp(14px, 1.06vw, 17px);
    color: var(--muted);
    line-height: 1.47;
    margin-top: 8px;
    overflow-wrap: anywhere;
  }
  .values,
  .single,
  .calls,
  .recent {
    margin-top: 13px;
    border-top: 1px solid var(--rule);
  }
  .single {
    display: block;
    color: var(--gold);
    font-size: 13px;
    padding-block: 9px;
    overflow-wrap: anywhere;
  }
  .values {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-block: 8px;
    border-block: 1px solid var(--rule);
    margin-bottom: 13px;
  }
  .value {
    display: flex;
    align-items: center;
    text-align: left;
    gap: 8px;
    min-height: 26px;
    font: 550 clamp(12px, 0.96vw, 14px)/1.45 var(--mono);
    letter-spacing: -0.3px;
    color: var(--gold);
  }
  .value code,
  .parent code {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .alt {
    color: var(--muted);
  }
  .alt:hover,
  .parent:hover code {
    color: var(--accent);
  }
  .alt :global(svg) {
    margin-left: auto;
    flex-shrink: 0;
  }
  .positions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    color: var(--ink);
    border-radius: 5px;
    background: var(--raised);
    margin-top: 7px;
  }
  .parent {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    text-align: left;
    margin-top: 10px;
    font-size: 13px;
    color: var(--soft);
  }
  .parent code {
    color: var(--muted);
    font-size: 12px;
  }
  .recent {
    padding-top: 10px;
  }
  .recent strong {
    display: block;
    font-size: 13px;
    font-weight: 540;
    margin-bottom: 5px;
  }
  .recent button {
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding: 4px 0;
    font: 12px var(--mono);
    color: var(--muted);
    white-space: normal;
    text-align: left;
    overflow-wrap: anywhere;
  }
  .recent button:hover {
    color: var(--gold);
  }
  .recent span {
    color: var(--soft);
  }
  @media (min-width: 861px) and (max-height: 875px), (min-width: 861px) and (max-width: 1099px) {
    .description {
      padding: 13px 15px;
    }
    h2 {
      font-size: 17.5px;
    }
    p {
      font-size: 14px;
      line-height: 1.41;
      margin-top: 6px;
    }
    .values {
      margin-block: 9px;
      padding-block: 5px;
      gap: 2px;
    }
    .value {
      min-height: 25px;
      font-size: 12px;
    }
  }
  @media (min-width: 861px) and (max-width: 1099px) and (max-height: 850px) {
    aside .toolbar {
      display: none;
    }
    .description {
      padding: 14px;
    }
    .value {
      font-size: 11.5px;
    }
  }
  @media (max-width: 860px) {
    aside {
      border-left: none;
      border-bottom: 1px solid var(--rule);
      order: 2;
    }
    aside .toolbar {
      display: none;
    }
    .description {
      padding: 15px 17px 17px;
    }
    .values {
      margin-block: 9px;
      padding-block: 5px;
    }
    p {
      margin-top: 5px;
    }
    .recent {
      max-height: 86px;
      overflow: auto;
    }
  }
</style>
