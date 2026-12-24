<script lang="ts">
  import type * as Coverage from '@wyq/trace/Coverage';
  import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
  import * as Paint from './Paint.ts';

  interface SideNote {
    readonly line: number;
    readonly text: string;
    readonly side: 'A' | 'B' | 'Both';
  }

  interface Props {
    readonly source: FunctionSource;
    readonly runs: ReadonlyArray<Coverage.RegionHits>;
    /** The lines to show, both included. */
    readonly range: { readonly from: number; readonly to: number };
    /** Lines to point at. */
    readonly focus?: { readonly from: number; readonly to: number } | undefined;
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

  const painted = $derived(Paint.dedent(Paint.paint(source.detail, source.lines, runs, range)));
  const gutter = $derived(`${String(range.to).length + 1}ch`);

  const isFocused = (line: number): boolean =>
    focus !== undefined && line >= focus.from && line <= focus.to;

  const counts = new Intl.NumberFormat('en-US', { notation: 'compact' });
</script>

<div
  class={['code', runs.length > 1 && 'is-pair']}
  style:--gutter={gutter}
>
  <pre><code
      >{#each painted as line (line.number)}<span
          class={['line', isFocused(line.number) && 'is-focused']}
          style:--indent={line.indent}
          data-line={line.number}
          ><span class="number">{line.number}</span>{#if hasCounts}<span class="count"
              >{line.hits === undefined || line.hits.every((hits) => hits === 0)
                ? ''
                : line.hits.map((hits) => counts.format(hits)).join('/')}</span
            >{/if}<span class="text"
            >{#each line.segments as segment, index (index)}<span
                class={segment.isComment ? 'comment' : `ink-${segment.ink}`}>{#each Paint.breakable(segment) as piece, at (at)}{#if piece === '->'}<wbr /><span
                    class="arrow">{piece}</span
                  >{:else}{piece}{#if piece.endsWith('(') && !segment.isComment}<wbr />{/if}{/if}{/each}</span
              >{/each}{#if values.has(line.number)}<span class="value"
                >{values.get(line.number)}</span
              >{/if}</span
          ></span
        >{#each notes.filter((note) => note.line === line.number) as note, index (index)}<span
            class="note"
            style:--indent={line.indent}><span class="board board-{note.side}">{note.text}</span
            ></span
          >{/each}{/each}</code
    ></pre>
</div>

<style>
  .code {
    container-type: inline-size;
    font-family: var(--font-mono);
    font-size: var(--text-code);
    line-height: var(--text-code--line-height);
    font-variant-ligatures: none;
  }

  pre {
    --indent-kept: 1;

    margin: 0;
    padding-block: 0.75rem;
  }

  @container (width < 40rem) {
    pre {
      --indent-kept: 0.5;
    }
  }

  .line {
    display: flex;
    align-items: baseline;
    min-height: calc(var(--text-code) * var(--text-code--line-height));
    padding-right: 1rem;
  }

  .number,
  .count {
    flex: none;
    color: var(--color-faint);
    text-align: right;
    user-select: none;
  }

  .number {
    width: calc(var(--gutter) + 0.5rem);
    padding-right: 0.5rem;
  }

  .count {
    width: 6ch;
    font-size: 0.6875rem;
    color: var(--color-muted);
  }

  .text {
    --hang: 2ch;

    min-width: 0;
    padding-left: calc(1rem + var(--indent) * var(--indent-kept) * 1ch + var(--hang));
    text-indent: calc(var(--hang) * -1);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .arrow {
    white-space: nowrap;
  }

  .is-focused {
    background: var(--color-ground);
    box-shadow: inset 3px 0 0 var(--color-ink);
  }

  .is-focused .number {
    color: var(--color-ink);
    font-weight: 700;
  }

  .comment {
    color: var(--color-muted);
  }

  .ink-None {
    color: var(--color-faint);
  }

  .ink-A,
  .ink-B,
  .ink-Both {
    color: var(--color-ink);
  }

  .is-pair .ink-A {
    background: var(--color-blue-wash);
    color: var(--color-blue-deep);
  }

  .is-pair .ink-B {
    background: var(--color-orange-wash);
    color: var(--color-orange-deep);
  }

  .value {
    display: inline-block;
    padding-left: 2ch;
    text-indent: 0;
    color: var(--color-blue-deep);
  }

  .note {
    display: block;
    padding: 0.25rem 1rem 0.375rem
      calc(var(--gutter) + 1.5rem + min(var(--indent) * var(--indent-kept), 12) * 1ch);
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

  .board-Both {
    background: var(--color-ink);
    color: var(--color-paper);
  }
</style>
