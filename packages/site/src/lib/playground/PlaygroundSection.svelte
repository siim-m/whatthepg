<script lang="ts">
  import Chapter from '#lib/figures/Chapter.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import Nearby from '#lib/figures/Nearby.svelte';
  import Prose from '#lib/figures/Prose.svelte';
  import { holdAtTop } from '#lib/reading/HoldAtTop.ts';
  import Playground from './Playground.svelte';
  import * as Shared from './Shared.ts';
  import { tables } from './Shop.ts';
  import type { Queries } from './Trial.ts';

  let link = $state.raw<Queries | 'Damaged'>();
  let section = $state.raw<HTMLElement>();
  let letGo: (() => void) | undefined;

  const readLink = (): boolean => {
    const found = Shared.fromHash(location.hash);

    if (found === undefined) return false;

    link = found;

    return true;
  };

  const goThere = (): void => {
    if (section === undefined) return;

    letGo?.();
    letGo = holdAtTop(section);
  };

  // WARNING: the browser gives a reader who reloads or comes back their old place on the page.
  const isArrival = (): boolean =>
    performance
      .getEntriesByType('navigation')
      .every((entry) => entry instanceof PerformanceNavigationTiming && entry.type === 'navigate');

  const arrive = () => {
    if (readLink() && isArrival()) goThere();

    return () => letGo?.();
  };
</script>

<svelte:window
  onhashchange={() => {
    if (readLink()) goThere();
  }}
/>

<div
  bind:this={section}
  {@attach arrive}
>
  <Chapter
    id="try"
    title="Try your own"
  >
    <Prose>
      <p>
        The Postgres in this tab will run almost anything you give it. Write a query twice with one
        small difference, and see where the two part. A few more pairs to start with:
      </p>
    </Prose>
    <Nearby
      height={{ phone: 57, tablet: 33, desktop: 30 }}
      isWanted={link !== undefined}
    >
      <Playground
        {link}
        onReveal={() => letGo?.()}
      />
    </Nearby>
    <Prose>
      <details
        id="shop"
        class="scroll-mt-8"
      >
        <summary class="font-bold">What is in the shop</summary>
        {#each tables as { name, rows, columns } (name)}
          <h3><code>{name}</code></h3>
          <p class="text-label text-muted mt-1!">{Format.count(rows)} rows</p>
          <ul class="mt-3">
            {#each columns as column (column.name)}
              <li class="border-rule grid grid-cols-3 items-baseline gap-x-3 border-t py-1">
                <span class="font-mono text-[0.875rem]">{column.name}</span>
                <span class="text-muted font-mono text-[0.875rem]">{column.type}</span>
                <span class="text-label">{column.index ?? ''}</span>
              </li>
            {/each}
          </ul>
        {/each}
        <p class="mt-5">
          You can create tables and indexes and change settings with <code>SET</code>. PL/pgSQL and
          the extension <code>pageinspect</code> are installed, and
          <code>CREATE EXTENSION pg_trgm</code> adds another.
        </p>
        <p>
          There are no other extensions, no ICU, no libxml, no JIT compiler and no parallel workers.
          There is one connection and one database. A statement is stopped after about 20 seconds,
          or when its result gets too large for a browser tab.
        </p>
      </details>
    </Prose>
  </Chapter>
</div>
