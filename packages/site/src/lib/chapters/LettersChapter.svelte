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
    `${Format.count(facts.lastWhole + 1)} letters`,
    `${Format.count(facts.lastWhole)} letters`,
  ] as const);
</script>

<Chapter
  id="letters"
  title="One more letter"
>
  <Prose>
    <p>
      Here are a thousand notes, each {Format.count(facts.lastWhole)} letters long. They fill
      {Format.count(facts.before.pages)} pages of 8 kB. Make every note one letter longer.
    </p>
  </Prose>
  <Nearby height={44}>
    <div class="column-wide"><LettersFigure /></div>
  </Nearby>
  <Prose>
    <p>
      {Format.count(facts.before.pages)} pages became {Format.count(facts.after.pages)}. A
      <code>SELECT count(*)</code> now has that much less to read, because the table is smaller with
      more text in it. When a row is about to be stored, Postgres compares its size with a limit:
    </p>
  </Prose>
  <Recorded
    name="letters"
    height={24}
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
      The limit is the largest row of which four fit on a page. A row under it is stored as it is,
      however wasteful the text. A row over it goes to a routine that tries to make it smaller,
      first by compressing its longest value. {Format.count(facts.lastWhole + 1)} times the letter x
      compresses rather well.
    </p>
    <p>
      Real text isn’t all x’s, so try random letters. They can’t be compressed, and then Postgres
      does something else: it moves the text to a second table that you never see, cut into pieces,
      and leaves a pointer in the row. In total that takes more room, but the table itself drops to
      {Format.count(facts.randomAfter.pages)} pages. Queries that don’t look at the text get faster
      at that letter, and queries that do look get slower.
    </p>
  </Prose>
</Chapter>
