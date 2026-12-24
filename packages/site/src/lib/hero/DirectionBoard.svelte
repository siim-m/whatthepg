<!-- @component A road sign with the chapters as its exits, which is the page's table of contents. -->
<script lang="ts">
  import { holdAtTop } from '#lib/playground/HoldAtTop.ts';
  import type { ChapterLink } from './Chapters.ts';

  const { chapters }: { readonly chapters: ReadonlyArray<ChapterLink> } = $props();

  const goTo = (id: string): void => {
    const chapter = document.querySelector<HTMLElement>(`#${id}`);

    if (chapter !== null) holdAtTop(chapter);
  };
</script>

<nav
  class="board"
  aria-label="Chapters"
>
  <ol>
    {#each chapters as { id, title } (id)}
      <li>
        <a
          href="#{id}"
          onclick={() => goTo(id)}
        >
          <svg
            viewBox="0 0 40 48"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              class="road"
              d="M4 0 V48"
              vector-effect="non-scaling-stroke"
            />
            <path
              d="M4 0 C4 18 12 24 40 24"
              vector-effect="non-scaling-stroke"
            />
          </svg>
          <span>{title}</span>
        </a>
      </li>
    {/each}
  </ol>
</nav>

<style>
  .board {
    padding: 1.25rem clamp(1.125rem, 4vw, 1.5rem);
    border-radius: var(--radius-sign);
    background: var(--color-blue);
    box-shadow:
      inset 0 0 0 4px var(--color-blue),
      inset 0 0 0 6px var(--color-paper);
    color: var(--color-paper);
  }

  a {
    display: grid;
    grid-template-columns: clamp(1.75rem, 7vw, 2.5rem) 1fr;
    gap: 0.75rem;
    min-height: 2.75rem;
    align-items: center;
    font-size: clamp(1.125rem, 3.4vw, 1.5rem);
    font-weight: 700;
    line-height: 1.2;
    text-decoration-thickness: 2px;
    text-underline-offset: 0.2em;
  }

  a:hover {
    text-decoration-line: underline;
  }

  a:focus-visible {
    outline-color: var(--color-paper);
  }

  span {
    text-wrap: balance;
    padding-block: 0.375rem 0.125rem;
  }

  svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  path {
    fill: none;
    stroke: currentcolor;
    stroke-width: 5;
  }

  li:last-child .road {
    display: none;
  }
</style>
