<script lang="ts">
  import * as Atlas from '@whatthepg/trace/Atlas';
  import { count, plural } from '#lib/site/Format.ts';
  import Icon from '#lib/site/Icon.svelte';
  import IndexRange from './IndexRange.svelte';
  import { searchPositions } from './IndexSearch.ts';
  import { tourOf, type Tour } from './Tour.ts';
  import type { TracePlayer } from './TracePlayer.svelte.ts';
  import { letter, type Tracer } from './Tracer.svelte.ts';

  const { player, tracer }: { readonly player: TracePlayer; readonly tracer: Tracer } = $props();

  const workspace = $derived(tracer.workspace);
  const stop = $derived(player.stop);

  const branch = $derived(
    workspace.branch?.values[player.result.side].event === player.event
      ? workspace.branch
      : undefined
  );

  const opposite = $derived(player.result.side === 0 ? 1 : 0);

  const parent = $derived(
    Atlas.nameOf(player.atlas, player.frames.functionIndex[player.parent] ?? 0)
  );

  const points = $derived(
    player.call ? searchPositions(player.atlas, player.result.run, player.call) : []
  );

  const at = $derived(points.findLastIndex((p) => p.event <= player.event));
  const current = $derived(points[at]);
  const countOnly = $derived(player.missing !== undefined);

  const partial = $derived(
    player.frames.isPartial[player.frame] ||
      player.trace.gaps.has(player.frame) ||
      player.event >= player.trace.completeUntil
  );

  let other = $state.raw<Tour>();
  const paired = $derived(stop && other?.stops.find((item) => item.label === stop.label));

  const comparable = $derived(
    workspace.comparable &&
      !workspace.changed &&
      !workspace.sandbox &&
      !!stop?.value &&
      !!paired?.value &&
      stop.value !== paired.value
  );

  $effect(() => {
    const result = workspace.other;
    other = undefined;

    if (!result || !workspace.comparable) return;
    let active = true;
    void tourOf(player.lab, player.atlas, result, player.scenario).then(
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
    if (!workspace.other || !paired) return;

    if (stop) workspace.highlight = stop.label;
    tracer.target = { result: workspace.other, event: paired.event };
    tracer.select(opposite);
  };
</script>

<section
  class="callout"
  aria-label="What happened at this step"
>
  {#key player.frame + '-' + (stop?.label ?? '')}
    <div class="callout-inner">
      {#if stop}
        <div class="head-row">
          <h2>{stop.title}</h2>
        </div>
        <p class="body">{stop.text}{#if stop.detail}{' ' + stop.detail}{/if}</p>
        {#if stop.value}
          <div class="values">
            <div class="value active">
              <span class={['letter', player.result.side === 1 && 'b']}>
                {letter(player.result.side)}
              </span><code>{stop.value}</code>
            </div>
            {#if comparable && workspace.other && paired}
              <button
                class="value alt"
                title="Switch to the other query at this step"
                disabled={tracer.busy}
                onclick={openOpposite}
              >
                <span class={['letter', workspace.other.side === 1 && 'b']}>
                  {letter(workspace.other.side)}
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
        </div>
        <p class="body">
          Both queries reached line {branch.line} and got opposite answers. Pick the other value to
          inspect its trace.
        </p>
        <div class="values">
          <div class="value active">
            <span class={['letter', player.result.side === 1 && 'b']}>
              {letter(player.result.side)}
            </span><code>{branch.values[player.result.side].text}</code>
          </div>
          <button
            class="value alt"
            title="Switch to the other query at this line"
            disabled={tracer.busy}
            onclick={() => tracer.jump(opposite, branch)}
          >
            <span class={['letter', opposite === 1 && 'b']}>{letter(opposite)}</span><code>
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
            onclick={() => player.seek(player.event)}
          >
            Back to event {count(player.event + 1)}
          </button>
        </div>
        <p class="body">
          Postgres called <code>{player.name}</code> {count(player.entry?.count ?? 0)} times, but no
          individual call was stored in the buffer.
        </p>
      {:else if current}
        <div class="head-row">
          <h2>Which half still fits?</h2>
        </div>
        <p class="body">
          Postgres checks the middle key on this index page to rule out half the remaining slots.
        </p>
      {:else}
        <div class="head-row">
          <h2 class="fn-name">{player.name}</h2>
          {#if player.value}<code class="inline-val">{player.value}</code>{/if}
        </div>
        <p class="body">
          {#if partial}
            Some of this call is missing because the recorder filled its buffer.
          {:else if player.event === player.frames.start[player.frame]}
            Entered <code>{player.name}</code>. Use Next line below to step through this call.
          {:else if player.event === player.call?.end}
            This call ended here.
          {:else if !player.exact}
            Staying on the last matched source line in {player.file}.
          {:else}
            Line {player.moment?.line} in {player.file}.
          {/if}
        </p>
        <div class="meta-row">
          <span>{plural(player.entry?.count ?? 0, 'call', 'calls')} total</span>
          {#if player.instances.length > 1}
            <div class="mini-pager">
              <button
                class="square"
                aria-label="Previous call"
                disabled={player.index <= 0}
                onclick={() => player.enter(player.instances[player.index - 1])}
              >
                <Icon
                  name="left"
                  size={14}
                />
              </button>
              <span>Call {player.index + 1} / {count(player.instances.length)}</span>
              <button
                class="square"
                aria-label="Next call"
                disabled={player.index === player.instances.length - 1}
                onclick={() => player.enter(player.instances[player.index + 1])}
              >
                <Icon
                  name="right"
                  size={14}
                />
              </button>
            </div>
          {/if}
          {#if player.parent >= 0}
            <button
              class="caller"
              title="Jump to the calling function"
              onclick={() => player.enter(player.parent)}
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
              onclick={() => player.seek(points[at - 1]?.event)}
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
              onclick={() => player.seek(points[at + 1]?.event)}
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
    padding: 10px 16px;
    flex: none;
  }
  .callout-inner {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .head-row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }
  h2 {
    font-size: 15.5px;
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
  .body {
    font-size: 13.5px;
    line-height: 1.44;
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
