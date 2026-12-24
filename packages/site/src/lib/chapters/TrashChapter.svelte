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
      of one page of the users table. User 10,000 has been updated a number of times. Keep pressing
      <code>UPDATE</code>, and <code>SELECT</code> them whenever you like.
    </p>
  </Prose>
  <Nearby height={62}>
    <div class="column-wide"><TrashFigure /></div>
  </Nearby>
  <Prose>
    <p>
      Until update {facts.updates}, a <code>SELECT</code> leaves the old versions alone and has to
      look through all of them to find the right one. The first <code>SELECT</code> after that
      throws them all out. It is a query that only reads, and it frees the space of
      {facts.updates} dead rows. It does so inside a read-only transaction too. The bytes stay
      behind until something is written over them, which is the pale text in the free space. This is
      what the <code>SELECT</code> checks before reading a page:
    </p>
  </Prose>
  <Recorded
    name="trash"
    height={26}
  >
    {#snippet children(pair)}
      <div class="column-wide">
        <DecidingLine
          {pair}
          functionName="heap_page_prune_opt"
          line={323}
          before={12}
          after={6}
          {labels}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      If less than a tenth of the page is free, somebody has to clean up, and it may as well be
      whoever is there. After {facts.updates - 1} updates there were
      {Format.count(facts.freeBefore)} bytes left, one more than the limit of
      {Format.count(facts.limit)}. After {facts.updates} there were {Format.count(facts.freeAfter)}.
      So if a plain <code>SELECT</code> ever shows up in your monitoring as a write, this is one of
      the things it was doing. Vacuum does the same job more thoroughly, but on a busy table much of
      the cleaning is done by readers passing through.
    </p>
  </Prose>
</Chapter>
