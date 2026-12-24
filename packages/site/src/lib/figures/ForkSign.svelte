<!-- @component Two road signs where a road forks: blue for the direct way, orange for the detour. -->
<script
  lang="ts"
  module
>
  export interface Board {
    /** What was asked, which is what differs between the two. */
    readonly title: string;
    readonly isCode?: boolean;
    /** What came of it, the most telling first. */
    readonly facts: ReadonlyArray<string>;
  }
</script>

<script lang="ts">
  import Sql from './Sql.svelte';

  interface Props {
    readonly a: Board;
    readonly b: Board;
    /** The part of the query that is the same on both boards. */
    readonly shared?: string;
  }

  const { a, b, shared }: Props = $props();
</script>

{#if shared !== undefined}
  <p class="mb-3 font-mono text-[0.9375rem] font-bold sm:text-[1.0625rem]"><Sql text={shared} /></p>
{/if}
<div class="fork">
  <svg
    class="road"
    viewBox="0 0 96 200"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <path
      class="trunk"
      d="M0 100 H34"
      vector-effect="non-scaling-stroke"
    />
    <path
      class="way-a"
      d="M34 100 C64 100 56 50 96 50"
      vector-effect="non-scaling-stroke"
    />
    <path
      class="way-b"
      d="M34 100 C64 100 56 150 96 150"
      vector-effect="non-scaling-stroke"
    />
  </svg>
  <div class="boards">
    {#each
      [
        { board: a, side: 'a' },
        { board: b, side: 'b' },
      ] as { board, side } (side)
    }
      <div class="board board-{side}">
        <span class={['title', board.isCode === true && 'is-code']}>{board.title}</span>
        <span class="facts">
          {#each board.facts as fact, index (index)}<span>{fact}</span>{/each}
        </span>
      </div>
    {/each}
  </div>
</div>

<style>
  .fork {
    display: grid;
    grid-template-columns: clamp(2.5rem, 9vw, 6rem) 1fr;
  }

  .road {
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  path {
    fill: none;
    stroke-width: 10;
  }

  .trunk {
    stroke: var(--color-ink);
  }

  .way-a {
    stroke: var(--color-blue);
  }

  .way-b {
    stroke: var(--color-orange);
  }

  .boards {
    display: grid;
    gap: 0.625rem;
  }

  .board {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.25rem 1.5rem;
    min-height: 5rem;
    align-content: center;
    padding: 1rem 1.375rem 0.75rem;
    border-radius: var(--radius-sign);
  }

  .board-a {
    background: var(--color-blue);
    box-shadow:
      inset 0 0 0 4px var(--color-blue),
      inset 0 0 0 6px var(--color-paper);
    color: var(--color-paper);
  }

  .board-b {
    background: var(--color-orange);
    box-shadow:
      inset 0 0 0 4px var(--color-orange),
      inset 0 0 0 6px var(--color-ink);
    color: var(--color-ink);
  }

  .title {
    font-size: clamp(1.25rem, 3.4vw, 1.75rem);
    font-weight: 800;
    line-height: 1.15;
  }

  .is-code {
    font-family: var(--font-mono);
    font-size: clamp(1.0625rem, 3vw, 1.4375rem);
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1.25rem;
    font-size: 1.0625rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .facts > :first-child {
    font-weight: 800;
  }
</style>
