<script lang="ts">
  import Chapter from '#lib/figures/Chapter.svelte';
  import DecidingLine from '#lib/figures/DecidingLine.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import Nearby from '#lib/figures/Nearby.svelte';
  import Prose from '#lib/figures/Prose.svelte';
  import Recorded from '#lib/figures/Recorded.svelte';
  import LettersFigure from './LettersFigure.svelte';
  import type { Summary } from './Summary.ts';

  const { facts }: { readonly facts: Summary['letters'] } = $props();

  const labels = $derived([
    `${Format.count(facts.lastWhole)} letters`,
    `${Format.count(facts.lastWhole + 1)} letters`,
  ] as const);
</script>

<Chapter
  id="letters"
  title="One more letter"
>
  <Prose>
    <p>
      Here are a thousand notes, each {Format.count(facts.lastWhole)} letters long. They fill
      {Format.count(facts.before.pages)} pages of 8&nbsp;kB. Make every note one letter longer.
    </p>
  </Prose>
  <Nearby height={{ phone: 39, tablet: 26, desktop: 29 }}>
    <div class="column-wide"><LettersFigure /></div>
  </Nearby>
  <Prose>
    <p>
      {Format.count(facts.before.pages)} pages became {Format.count(facts.after.pages)}. The table
      is smaller with more text in it, and a <code>SELECT count(*)</code> has that much less to
      read. When a row is about to be stored, Postgres compares its size with a limit:
    </p>
  </Prose>
  <Recorded
    name="letters"
    height={{ phone: 39, tablet: 25, desktop: 25 }}
  >
    {#snippet children(pair)}
      <div class="column-wide">
        <DecidingLine
          {pair}
          functionName="heap_prepare_insert"
          line={2268}
          before={8}
          after={5}
          {labels}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      The limit is the largest row of which four fit on a page. A row up to that size is stored as
      it is, however wasteful the text. A larger one goes to a routine that tries to shrink it,
      first by compressing its longest value. {Format.count(facts.lastWhole + 1)} times the letter x
      compresses to {Format.count(facts.after.storedBytes)}&nbsp;bytes with pglz, Postgres’ own
      compressor.
    </p>
    <p>
      Real text isn’t all x’s. How far it shrinks depends on how much it repeats itself, so take the
      worst case, random letters. The compressor finds too little to save in those and gives up.
      Then Postgres cuts the text into pieces, moves them to a side table, the TOAST table, and
      leaves a pointer in the row. In total that takes more room, but the table itself drops to
      {Format.count(facts.randomAfter.pages)} pages.
    </p>
    <p>
      Counting the notes gets cheaper, and searching their text gets dearer. Every note now takes
      three more visits to a page, two in the index of the side table and one in the side table
      itself. That makes {Format.count(facts.pageVisits.after)} visits, where it was
      {Format.count(facts.pageVisits.before)} with one letter less.
    </p>
  </Prose>
</Chapter>
