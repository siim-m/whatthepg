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
  <Nearby height={{ phone: 73, tablet: 79, desktop: 37 }}>
    <div class="column-wide"><PagesFigure /></div>
  </Nearby>
  <Prose>
    <p>
      Go through all the pages and you will have looked at {Format.count(facts.users)} rows, but
      {Format.count(facts.neverShown)} of the {Format.count(facts.users)} users were never on any of
      them. User {facts.mostShown.id} was on {facts.mostShown.times} pages.
    </p>
    <p>
      The cause is an optimization. To show you ten rows, Postgres doesn’t need to sort
      {Format.count(facts.users)}. It can keep the best ten it has seen so far and throw away the
      rest. It switches to that as soon as it has collected more than twice as many rows as it
      needs:
    </p>
  </Prose>
  <Recorded
    name="pages"
    height={{ phone: 63, tablet: 42, desktop: 42 }}
  >
    {#snippet children(pair)}
      <div class="column-wide">
        <DecidingLine
          {pair}
          functionName="tuplesort_puttuple_common"
          line={1139}
          before={12}
          after={14}
          labels={['Page 1', 'Page 2']}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      Page 2 is <code>LIMIT 10 OFFSET 10</code>, which to Postgres is a new query. It starts over,
      keeps the best twenty and skips the first ten of them. Everyone on these two pages is from
      {facts.countries.join(' or ')}, so as far as <code>ORDER BY country</code> is concerned they
      are all equal. Which equals are kept, and in what order they come out, depends on how many
      rows are kept. The best ten aren’t the first half of the best twenty.
    </p>
    <p>
      From page {facts.firstSteady} on, twice the number of rows is the whole table or more, so the
      switch never happens. Postgres sorts everything the ordinary way, and nobody is on two of
      those pages. None of this is a bug. <code>ORDER BY country</code> says nothing about the order
      within a country. Sort by <code>country, id</code> above, and every user appears exactly once.
    </p>
  </Prose>
</Chapter>
