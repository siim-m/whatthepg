<script lang="ts">
  import Chapter from '#lib/figures/Chapter.svelte';
  import DecidingLine from '#lib/figures/DecidingLine.svelte';
  import ForkSign from '#lib/figures/ForkSign.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import Nearby from '#lib/figures/Nearby.svelte';
  import Prose from '#lib/figures/Prose.svelte';
  import Recorded from '#lib/figures/Recorded.svelte';
  import ForkList from '#lib/playground/ForkList.svelte';
  import * as Lookup from './Lookup.ts';
  import PairMap from './PairMap.svelte';

  const { facts }: { readonly facts: Lookup.Facts } = $props();

  const factsOf = (trip: Lookup.Trip): ReadonlyArray<string> => [
    Format.duration(trip.milliseconds),
    Format.plural(trip.pages, 'page', 'pages'),
    `${Format.count(trip.calls)} calls`,
  ];

  const timesAsLong = $derived(
    Number((facts.decimal.milliseconds / facts.whole.milliseconds).toPrecision(2))
  );
</script>

<Chapter
  id="decimal"
  title="One decimal point"
>
  <Prose>
    <p>
      Ask for order <code>42.0</code> instead of <code>42</code>. It is the same number, and you get
      the same row. It takes about {Format.count(timesAsLong)} times as long.
    </p>
  </Prose>
  <div class="column-wide">
    <ForkSign
      shared="SELECT * FROM orders"
      a={{ title: 'WHERE id = 42', isCode: true, facts: factsOf(facts.whole) }}
      b={{ title: 'WHERE id = 42.0', isCode: true, facts: factsOf(facts.decimal) }}
    />
    <p class="text-label text-muted mt-3 max-w-[42rem]">
      Each time is the middle of {Lookup.timings} runs with nothing recorded. The run that this page
      opens with was recorded line by line, and that one took
      {Format.duration(facts.whole.recordedMilliseconds)}.
    </p>
  </div>
  <Prose>
    <p>
      This is the map from the top of the page with both queries printed on it, one in
      <span class="a">blue</span> and one in <span class="b">orange</span>. Where they ran the same
      line, the two inks make it dark, and most of the lines are the same. Where they differ, blue
      searches an index. Orange reads the whole table, turning every id into a decimal and comparing
      it.
    </p>
  </Prose>
  <Nearby height={{ phone: 34, tablet: 36, desktop: 36 }}><PairMap name="lookup" /></Nearby>
  <Prose>
    <p>
      This Postgres keeps a log of its way through the code, so comparing the two logs shows where
      the runs part. Here they are as two roads. Pick a fork to see the code behind it. It opens at
      the one that decides the rest.
    </p>
  </Prose>
  <Recorded
    name="lookup"
    height={{ phone: 60, tablet: 47, desktop: 61 }}
  >
    {#snippet children(pair, atlas)}
      <div class="column-wide">
        <ForkList
          {atlas}
          {pair}
          opensAt={{ functionName: 'make_fn_arguments', line: 2023 }}
          labels={['42', '42.0']}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      That one is about types. The scanner, which cuts your text into words and numbers, sees the
      dot in <code>42.0</code>, so the number becomes a <code>numeric</code>, Postgres’ type for
      decimals. The <code>id</code> column holds integers. Postgres has no operator that compares an
      integer with a decimal, so it takes the one for two decimals and checks which side has to be
      converted. In <code>make_fn_arguments</code>, 23 stands for <code>integer</code> and 1700 for
      <code>numeric</code>.
    </p>
    <p>
      The side that gets converted is the column. The condition is now
      <code>id::numeric = 42.0</code>, and that is what reaches the planner, which decides how to
      find your rows. It goes through the table’s indexes and asks of each whether it is built on
      the left side of the condition:
    </p>
  </Prose>
  <Recorded
    name="lookup"
    height={{ phone: 42, tablet: 28, desktop: 28 }}
  >
    {#snippet children(pair)}
      <div class="column-wide">
        <DecidingLine
          {pair}
          functionName="match_opclause_to_indexcol"
          line={2943}
          before={3}
          after={12}
          labels={['42', '42.0']}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      The index is on <code>id</code>, and the condition is about <code>id::numeric</code>. They
      don’t match, so the index is out. What is left is to read all
      {Format.count(facts.decimal.rowsRead)} orders and turn each id into a decimal to compare it
      with yours.
    </p>
    <p>
      The same happens when a driver or an ORM sends a number as a decimal. You get the right rows,
      so nothing looks wrong but the time. <code>EXPLAIN</code> gives it away with
      <code>Filter: ((id)::numeric = 42.0)</code>.
    </p>
  </Prose>
</Chapter>
