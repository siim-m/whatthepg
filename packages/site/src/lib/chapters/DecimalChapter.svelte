<script lang="ts">
  import Chapter from '#lib/figures/Chapter.svelte';
  import DecidingLine from '#lib/figures/DecidingLine.svelte';
  import ForkSign from '#lib/figures/ForkSign.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import Nearby from '#lib/figures/Nearby.svelte';
  import Prose from '#lib/figures/Prose.svelte';
  import Recorded from '#lib/figures/Recorded.svelte';
  import ForkList from '#lib/playground/ForkList.svelte';
  import PairMap from './PairMap.svelte';
  import type { Summary, Trip } from './Summary.ts';

  const { facts }: { readonly facts: Summary['lookup'] } = $props();

  const factsOf = (trip: Trip): ReadonlyArray<string> => [
    Format.duration(trip.milliseconds),
    Format.plural(trip.pages, 'page', 'pages'),
    `${Format.roughly(trip.calls)} calls`,
  ];

  // SYNC: these are the numbers of integer and numeric in Postgres' pg_type catalog.
  const typeNames = new Map([
    ['23', 'integer'],
    ['1,700', 'numeric'],
  ]);

  const nameTypes = (text: string): string =>
    text.replaceAll(/[\d,]+/gu, (number) => typeNames.get(number) ?? number);
</script>

<Chapter
  id="decimal"
  title="One decimal point"
>
  <Prose>
    <p>
      Now ask for order <code>42.0</code> instead of <code>42</code>. It is the same number, and you
      get the same row. It takes
      {Format.count(Math.round(facts.decimal.milliseconds / facts.whole.milliseconds))} times as
      long.
    </p>
  </Prose>
  <div class="column-wide">
    <ForkSign
      a={{ title: 'WHERE id = 42', isCode: true, facts: factsOf(facts.whole) }}
      b={{ title: 'WHERE id = 42.0', isCode: true, facts: factsOf(facts.decimal) }}
    />
  </div>
  <Prose>
    <p>
      This is the map from the top of the page with both queries printed on it, one in
      <span class="a">blue</span> and one in <span class="b">orange</span>. Where they ran the same
      line, the two inks make it dark. For most of the way they are one query. Then blue goes off
      through the index code, and orange reads the whole table and does arithmetic on decimals.
    </p>
  </Prose>
  <Nearby height={36}><PairMap name="lookup" /></Nearby>
  <Prose>
    <p>
      The recorder logs both runs in order, so finding where they part is a matter of comparing the
      two logs. Here they are as roads. Pick a fork to see the line of code behind it.
    </p>
  </Prose>
  <Recorded
    name="lookup"
    height={48}
  >
    {#snippet children(pair, atlas)}
      <div class="column-wide">
        <ForkList
          {atlas}
          {pair}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      Two of these decide everything. The scanner sees the dot and calls <code>42.0</code> a decimal
      number. Nothing has gone wrong yet. But the <code>id</code> column holds integers, and
      Postgres has no way to compare an integer with a decimal directly. So it checks whether
      something has to be converted.
    </p>
  </Prose>
  <Recorded
    name="lookup"
    height={34}
  >
    {#snippet children(pair)}
      <div class="column-wide">
        <DecidingLine
          {pair}
          functionName="make_fn_arguments"
          line={2023}
          before={6}
          after={8}
          pick="first"
          labels={['42', '42.0']}
          reword={nameTypes}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      For <code>42.0</code> it does, and what gets converted is the column. The condition is now
      <code>id::numeric = 42.0</code>, and that is what the planner has to work with. It goes
      through the indexes and asks of each one whether it covers the left side of the condition.
    </p>
  </Prose>
  <Recorded
    name="lookup"
    height={26}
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
      The index is on <code>id</code>. The condition is about <code>id::numeric</code>. They don’t
      match, so the index is out. What is left is to read all 100,000 orders and turn each id into a
      decimal to compare it with yours. This is what happens when a driver or an ORM sends a number
      as a decimal, and nothing in the result tells you.
    </p>
  </Prose>
</Chapter>
