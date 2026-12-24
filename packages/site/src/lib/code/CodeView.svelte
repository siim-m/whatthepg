<script lang="ts">
  import * as Coverage from '@wyq/trace/Coverage';
  import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
  import Lazy from './Lazy.svelte';
  import * as Paint from './Paint.ts';

  interface SideNote {
    readonly line: number;
    readonly text: string;
    readonly side: 'A' | 'B';
  }

  interface Props {
    readonly source: FunctionSource;
    readonly runs: ReadonlyArray<Coverage.RegionHits>;
    /** The lines to show, both included. */
    readonly range: Paint.Range;
    /** Lines to point at. */
    readonly focus?: Paint.Range | undefined;
    /** What the recorder saw, set under the line it belongs to. */
    readonly notes?: ReadonlyArray<SideNote>;
    /** Values that belong after a line's own text. */
    readonly values?: ReadonlyMap<number, string>;
    readonly hasCounts?: boolean;
  }

  const {
    source,
    runs,
    range,
    focus,
    notes = [],
    values = new Map(),
    hasCounts = false,
  }: Props = $props();

  const wholeLimit = 300;
  const blockLength = 60;

  // WARNING: base_yyparse has 23,000 lines, which take a browser seconds to lay out.
  const blocks = $derived.by((): ReadonlyArray<Paint.Range> => {
    const length = range.to - range.from + 1;

    return length <= wholeLimit
      ? [range]
      : Array.from({ length: Math.ceil(length / blockLength) }, (_, index) => {
          const from = range.from + index * blockLength;

          return { from, to: Math.min(range.to, from + blockLength - 1) };
        });
  });

  const indentLeftOut = $derived(Paint.sharedIndent(source.lines, range));

  const isFocused = (line: number): boolean =>
    focus !== undefined && line >= focus.from && line <= focus.to;

  const isNearFocus = ({ from, to }: Paint.Range): boolean =>
    blocks.length === 1 ||
    (focus !== undefined && focus.to >= from - blockLength && focus.from <= to + blockLength);

  const hasCode = ({ segments }: Paint.PaintedLine): boolean =>
    segments.some(({ isComment }) => !isComment);

  const countFormat = new Intl.NumberFormat('en-US', { notation: 'compact' });
  const widestCount = 4;

  const countsOf = (lines: Paint.Range): ((line: number) => string) => {
    if (!hasCounts) return () => '';

    const hits = runs.map((run) => Coverage.lineHits(source.detail, run, lines));

    return (line) => {
      const counts = hits.map((run) => run.get(line) ?? 0);

      return counts.every((count) => count === 0)
        ? ''
        : counts.map((count) => countFormat.format(count)).join('/');
    };
  };
</script>

{#snippet wrapping(text: string)}
  {#each Paint.breakable(text) as piece, at (at)}
    {#if piece === '->'}
      <wbr /><span class="arrow">{piece}</span>
    {:else}
      {piece}{#if piece.endsWith('(')}<wbr />{/if}
    {/if}
  {/each}
{/snippet}

<div
  class={['code', runs.length > 1 && 'is-pair']}
  style:--gutter="{String(range.to).length + 1}ch"
  style:--count-width="{runs.length * (widestCount + 1) - 1}ch"
>
  {#each blocks as block (`${source.functionIndex}:${block.from}`)}
    <Lazy
      lines={block.to - block.from + 1}
      isWanted={isNearFocus(block)}
    >
      {const painted = $derived(
        Paint.paint(source.detail, source.lines, runs, block, indentLeftOut)
      )}
      {const countOf = $derived(countsOf(block))}
      <pre><code
          >{#each painted as line (line.number)}<span
              class={['line', isFocused(line.number) && 'is-focused']}
              style:--indent={line.indent}
              data-line={line.number}
              ><span class="number">{line.number}</span>{#if hasCounts}<span class="count"
                  >{hasCode(line) ? countOf(line.number) : ''}</span
                >{/if}<span class="text"
                >{#each line.segments as segment, index (index)}<span
                    class={segment.isComment ? 'comment' : `ink-${segment.ink}`}>{#if segment.isComment}{segment.text}{:else}{@render wrapping(
                        segment.text
                      )}{/if}</span
                  >{/each}{#if values.has(line.number)}<span class="values"
                    >{#each values.get(line.number)?.split(', ') as value, at (at)}{at > 0
                        ? ', '
                        : ''}<span class="value">{@render wrapping(value)}</span>{/each}</span
                  >{/if}</span
              ></span
            >{#each notes.filter((note) => note.line === line.number) as note, index (index)}<span
                class="note"
                style:--indent={line.indent}><span class="board board-{note.side}">{@render wrapping(note.text)}</span
                ></span
              >{/each}{/each}</code
        ></pre>
    </Lazy>
  {/each}
</div>

<style>
  .code {
    --line-height: var(--text-code--line-height);
    --bar: 3px;

    container-type: inline-size;
    font-family: var(--font-mono);
    font-size: var(--text-code);
    line-height: var(--text-code--line-height);
    font-variant-ligatures: none;
    padding-block: 0.75rem;
  }

  pre {
    --indent-kept: 1;
    --indent-limit: 45cqi;
    --side: 1rem;

    margin: 0;
  }

  @container (width < 40rem) {
    pre {
      --indent-kept: 0.5;
      --indent-limit: 12ch;
      --side: 0.625rem;
    }
  }

  .line,
  .note {
    --indented: min(var(--indent) * var(--indent-kept) * 1ch, var(--indent-limit));
  }

  .line {
    display: flex;
    align-items: baseline;
    min-height: var(--line-height);
    padding-right: var(--side);
    /* WARNING: a shadow in place of this border leaves thin lines across the rows in Firefox. */
    border-left: var(--bar) solid transparent;
  }

  .number,
  .count {
    flex: none;
    color: var(--color-dim);
    text-align: right;
    user-select: none;
  }

  .number {
    width: calc(var(--gutter) + 0.5rem - var(--bar));
    padding-right: 0.5rem;
  }

  .count {
    width: var(--count-width);
    font-size: 0.6875rem;
  }

  .text {
    --hang: 2ch;

    min-width: 0;
    padding-left: calc(var(--side) + var(--indented) + var(--hang));
    text-indent: calc(var(--hang) * -1);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .arrow {
    white-space: nowrap;
  }

  .is-focused {
    border-color: var(--color-ink);
    background: var(--color-ground);
  }

  .is-focused .number {
    color: var(--color-ink);
    font-weight: 700;
  }

  .comment,
  .ink-None {
    color: var(--color-dim);
  }

  .ink-A,
  .ink-B,
  .ink-Both {
    color: var(--color-ink);
    font-weight: 600;
  }

  .is-pair .ink-A {
    background: var(--color-blue-wash);
    color: var(--color-blue-deep);
  }

  .is-pair .ink-B {
    background: var(--color-orange-wash);
    color: var(--color-orange-deep);
  }

  .values,
  .value {
    display: inline-block;
    text-indent: 0;
    color: var(--color-blue-deep);
  }

  .values {
    padding-left: 2ch;
  }

  .note {
    display: block;
    padding: 0.25rem var(--side) 0.375rem
      calc(var(--gutter) + 0.5rem + var(--side) + var(--indented));
    white-space: normal;
  }

  .note + .note {
    padding-top: 0;
  }

  .board {
    display: inline-block;
    padding: 0.2rem 0.625rem 0.125rem;
    border-radius: 0.25rem;
    font-family: var(--font-sans);
    font-size: 0.9375rem;
    font-weight: 600;
    line-height: 1.35;
  }

  .board-A {
    background: var(--color-blue);
    color: var(--color-paper);
  }

  .board-B {
    background: var(--color-orange);
    color: var(--color-ink);
  }
</style>
