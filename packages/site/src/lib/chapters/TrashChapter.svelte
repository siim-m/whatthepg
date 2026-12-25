<script lang="ts">
  import Chapter from '#lib/figures/Chapter.svelte';
  import DecidingLine from '#lib/figures/DecidingLine.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import Nearby from '#lib/figures/Nearby.svelte';
  import Prose from '#lib/figures/Prose.svelte';
  import Recorded from '#lib/figures/Recorded.svelte';
  import type { Summary } from './Summary.ts';
  import TrashFigure from './TrashFigure.svelte';

  const { facts }: { readonly facts: Summary['trash'] } = $props();

  const labels = $derived([
    `After ${facts.updates - 1} updates`,
    `After ${facts.updates} updates`,
  ] as const);
</script>

<Chapter
  id="trash"
  title="The SELECT that takes out the trash"
>
  <Prose>
    <p>
      An <code>UPDATE</code> in Postgres doesn’t change a row. It writes a new copy and leaves the
      old one where it was, in case another transaction still needs it. Below are the actual bytes
      of one page of the users table. User 10,000 is on it and has been updated a number of times.
      Keep pressing <code>UPDATE</code>, and <code>SELECT</code> the user whenever you like.
    </p>
  </Prose>
  <Nearby height={{ phone: 93, tablet: 54, desktop: 72 }}>
    <div class="column-wide"><TrashFigure /></div>
  </Nearby>
  <Prose>
    <p>
      Until update {facts.updates}, a <code>SELECT</code> leaves the old versions alone and has to
      look through all of them to find the current one. After update {facts.updates}, the next query
      that comes to the page throws them all out, even if it is a <code>SELECT</code> in a read-only
      transaction. Their bytes stay behind until something is written over them, which is the pale
      text in the free space. This is what a query checks when it comes to a page:
    </p>
  </Prose>
  <Recorded
    name="trash"
    height={{ phone: 61, tablet: 37, desktop: 37 }}
  >
    {#snippet children(pair)}
      <div class="column-wide">
        <DecidingLine
          {pair}
          functionName="heap_page_prune_opt"
          line={323}
          before={16}
          after={6}
          {labels}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      When a page holds rows that may be dead to everyone, and it is nearly full, somebody has to
      clean up, and it may as well be whoever is there. Nearly full means that less than a tenth of
      it is free. A lower <code>fillfactor</code> raises that limit, and a page where an
      <code>UPDATE</code> found no room counts as full too. After {facts.updates - 1} updates there
      were {Format.count(facts.freeBefore)} bytes left, one more than the limit of
      {Format.count(facts.limit)}. After {facts.updates} there were {Format.count(facts.freeAfter)}.
    </p>
    <p>
      So if a plain <code>SELECT</code> shows up in your monitoring as a write, this may be what it
      was doing. Vacuum does the same job more thoroughly, but between its visits whoever reads a
      crowded page cleans it up, be it for a <code>SELECT</code>, an <code>UPDATE</code> or a
      <code>DELETE</code>. A plain <code>INSERT</code> doesn’t, and neither does a query on a
      standby, which gets the cleaning from the primary.
    </p>
  </Prose>
</Chapter>
