<!-- @component The places where two runs part, and the code at the one that is picked. -->
<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import * as Explain from '@wyq/trace/Explain';
  import type * as Fork from '@wyq/trace/Fork';
  import CodeView from '#lib/code/CodeView.svelte';
  import * as Values from '#lib/code/Values.ts';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import SourceLink from '#lib/figures/SourceLink.svelte';
  import * as Decide from '#lib/run/Decide.ts';
  import Braid from './Braid.svelte';
  import { mainForks } from './MainForks.ts';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly pair: Decide.Pair;
  }

  const { atlas, pair }: Props = $props();

  const lab = getLab();
  const forks = $derived(mainForks(atlas, Decide.compare(atlas, pair).forks));

  let picked = $state(0);

  const index = $derived(Math.min(picked, Math.max(0, forks.length - 1)));

  const locate = async (known: Atlas.Atlas, [a, b]: Decide.Pair, fork: Fork.Fork) => {
    const source = await lab.functionSource(fork.functionIndex);
    const decision = Explain.explain(known, a.trace, b.trace, fork, source.detail);
    const line = decision?.startLine ?? source.detail.line;

    return { fork, source, line, lastLine: decision?.endLine ?? line, decision };
  };

  const places = $derived(await Promise.all(forks.map((fork) => locate(atlas, pair, fork))));
  const place = $derived(places[index]);

  const context = { before: 6, after: 14 };

  const notes = $derived(
    place === undefined
      ? []
      : (['A', 'B'] as const).flatMap((side, run) => {
          const { trace } = pair[run === 0 ? 0 : 1];
          const frame = place.fork.frames[run === 0 ? 0 : 1];

          const seen = Values.notesOf(atlas, trace, place.source, frame).findLast(
            ({ line }) => line >= place.line && line <= place.lastLine
          );

          const outcome = place.decision?.sides[run === 0 ? 0 : 1];

          const text =
            seen?.text ??
            (outcome === undefined || outcome.whenTrue + outcome.whenFalse === 0
              ? undefined
              : String(outcome.whenTrue > 0));

          return text === undefined
            ? []
            : [{ line: place.lastLine, side, text: `${side}: ${text}` }];
        })
  );
</script>

{#if place === undefined}
  <p class="py-6 text-[1.0625rem]">
    Both queries went the same way through the code, from the first step to the last.
  </p>
{:else}
  <Braid
    {forks}
    events={[pair[0].trace.eventCount, pair[1].trace.eventCount]}
    selected={index}
    onSelect={(wanted) => (picked = wanted)}
  />
  <div class="mt-2 grid gap-6 lg:grid-cols-[20rem_1fr]">
    <ol class="max-h-96 overflow-y-auto lg:max-h-[32rem]">
      {#each places as { fork, source, line }, at (at)}
        <li class="border-rule border-b last:border-b-0">
          <button
            type="button"
            class={[
              'block w-full px-3 pt-2.5 pb-1.5 text-left',
              at === index ? 'bg-ink text-paper' : 'hover:bg-ground',
            ]}
            aria-pressed={at === index}
            onclick={() => (picked = at)}
          >
            <span class="block truncate font-mono text-[0.8125rem] font-bold">
              {Atlas.nameOf(atlas, fork.functionIndex)}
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
        <SourceLink
          source={place.source}
          line={place.line}
        />
      </figcaption>
      <CodeView
        source={place.source}
        runs={place.fork.frames.map((frame, run) =>
          Explain.frameHits(atlas, pair[run === 0 ? 0 : 1].trace, frame)
        )}
        range={{
          from: Math.max(place.source.detail.line - 1, place.line - context.before),
          to: Math.min(place.source.detail.end, place.lastLine + context.after),
        }}
        focus={{ from: place.line, to: place.lastLine }}
        {notes}
      />
    </figure>
  </div>
{/if}
