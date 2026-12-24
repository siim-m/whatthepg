<!-- @component The line of C where two runs part, painted in both inks, with what each run saw there. -->
<script lang="ts">
  import * as Coverage from '@wyq/trace/Coverage';
  import CodeView from '#lib/code/CodeView.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Decide from '#lib/run/Decide.ts';
  import SourceLink from './SourceLink.svelte';

  interface Props {
    readonly pair: Decide.Pair;
    readonly functionName: string;
    readonly line: number;
    /** Where a statement that spans several lines ends. */
    readonly lastLine?: number;
    /** What to call each run in front of the values it saw. */
    readonly labels: readonly [a: string, b: string];
    readonly before?: number;
    readonly after?: number;
    /** Which call of the function to show, from 0, where the runs don’t part in it. */
    readonly call?: number;
    /** Which value to show when the line ran more than once. */
    readonly pick?: 'first' | 'last';
    /** Which value to show when a line has several, by the start of its text. */
    readonly only?: string;
    /** Turns a recorded value into words, such as a type's name for its number. */
    readonly reword?: (text: string) => string;
  }

  const {
    pair,
    functionName,
    line,
    lastLine = line,
    labels,
    before = 4,
    after = 6,
    call,
    pick = 'last',
    only,
    reword = (text) => text,
  }: Props = $props();

  const lab = getLab();

  const found = $derived(
    await Decide.decide(await lab.atlas(), pair, functionName, line, call, lab.functionSource)
  );

  const outcomeOf = (decision: Decide.Decision, hits: Coverage.RegionHits): string | undefined => {
    const branch = Coverage.branches(decision.source.detail, hits).find(
      ({ startLine }) => startLine === line
    );

    if (branch === undefined || branch.whenTrue + branch.whenFalse === 0) return undefined;

    return branch.whenTrue > 0 ? 'true' : 'false';
  };

  const notes = $derived(
    found === undefined
      ? []
      : (['A', 'B'] as const).flatMap((side, index) => {
          const here = found.notes[index === 0 ? 0 : 1].filter(
            (note) =>
              note.line >= line &&
              note.line <= lastLine &&
              (only === undefined || note.text.startsWith(only))
          );

          const note = pick === 'first' ? here[0] : here.at(-1);
          const text = note?.text ?? outcomeOf(found, found.hits[index] ?? (() => 0));

          return text === undefined
            ? []
            : [{ line: lastLine, side, text: `${labels[index]}: ${reword(text)}` }];
        })
  );
</script>

{#if found !== undefined}
  <figure class="rounded-control border-rule overflow-hidden border">
    <figcaption class="border-rule bg-ground border-b px-4 pt-2 pb-1.5">
      <SourceLink
        source={found.source}
        {line}
      />
    </figcaption>
    <CodeView
      source={found.source}
      runs={found.hits}
      range={{ from: line - before, to: lastLine + after }}
      focus={{ from: line, to: lastLine }}
      {notes}
    />
  </figure>
{/if}
