<script lang="ts">
  import Chapter from '#lib/figures/Chapter.svelte';
  import DecidingLine from '#lib/figures/DecidingLine.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import Nearby from '#lib/figures/Nearby.svelte';
  import Prose from '#lib/figures/Prose.svelte';
  import Recorded from '#lib/figures/Recorded.svelte';
  import PagesFigure from './PagesFigure.svelte';
  import type { Summary } from './Summary.ts';

  const { facts }: { readonly facts: Summary['pages'] } = $props();
</script>

<Chapter
  id="pages"
  title="Page 2 shows page 1 again"
>
  <Prose>
    <p>
      Here is a list of users, sorted by country, ten to a page. Nobody is adding or changing users.
      Press Next, and {Format.count(facts.repeatsOnSecond)} of the ten people on page 2 are people
      you have just seen on page 1.
    </p>
  </Prose>
  <Nearby height={48}>
    <div class="column-wide"><PagesFigure /></div>
  </Nearby>
  <Prose>
    <p>
      Click through every page and you will have looked at {Format.count(facts.users)} rows, but
      {Format.count(facts.neverShown)} of the {Format.count(facts.users)} users were never on any of
      them. User {facts.mostShown.id} was on {facts.mostShown.times} pages.
    </p>
    <p>
      The reason is a good optimization. To show you ten rows, Postgres doesn’t need to sort ten
      thousand. It can keep the best ten it has seen so far and throw away the rest, which is what
      it does as soon as it has collected twice as many rows as it needs:
    </p>
  </Prose>
  <Recorded
    name="pages"
    height={26}
  >
    {#snippet children(pair)}
      <div class="column-wide">
        <DecidingLine
          {pair}
          functionName="tuplesort_puttuple_common"
          line={1139}
          before={12}
          after={14}
          pick="last"
          labels={['Page 1', 'Page 2']}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      But page 2 isn’t “the next ten”. It is <code>LIMIT 10 OFFSET 10</code>, so Postgres starts
      over, keeps the best twenty, and skips the first ten of them. All those Canadians are equal as
      far as <code>ORDER BY country</code> is concerned, and in which order equals come out depends
      on how many rows were kept. Ten and twenty shuffle the same people differently, and page 2 is
      the second half of a new shuffle.
    </p>
    <p>
      From page {facts.firstSteady} on, twice the number of rows is the whole table, so Postgres
      sorts everything the ordinary way and the pages agree with each other again. None of this is a
      bug. You said the order of people within a country didn’t matter. Sort by
      <code>country, id</code> above, and every user appears exactly once.
    </p>
  </Prose>
</Chapter>
