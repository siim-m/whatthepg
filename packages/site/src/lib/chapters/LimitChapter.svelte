<script lang="ts">
  import Chapter from '#lib/figures/Chapter.svelte';
  import DecidingLine from '#lib/figures/DecidingLine.svelte';
  import ForkSign from '#lib/figures/ForkSign.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import Prose from '#lib/figures/Prose.svelte';
  import Recorded from '#lib/figures/Recorded.svelte';
  import type * as LimitCliff from './LimitCliff.ts';
  import LimitFigure from './LimitFigure.svelte';

  const { facts }: { readonly facts: LimitCliff.Facts } = $props();

  const lastSlow = $derived(facts.lastSlow);
  const labels = $derived([`LIMIT ${lastSlow + 1}`, `LIMIT ${lastSlow}`] as const);
  const slow = $derived(facts.points[lastSlow - 1]);
  const fast = $derived(facts.points[lastSlow]);

  const factsOf = (point: LimitCliff.Point | undefined): ReadonlyArray<string> =>
    point === undefined
      ? []
      : [Format.duration(point.milliseconds), `${Format.count(point.rowsRead)} orders read`];
</script>

<Chapter
  id="limit"
  title="LIMIT {lastSlow} is slower than LIMIT {lastSlow + 1}"
>
  <Prose>
    <p>
      You want the orders placed since 8 September, oldest first. There are
      {Format.count(facts.matches)} of them and you only need a screenful, so you add a
      <code>LIMIT</code>. Ask for {lastSlow} rows and it takes
      {Format.duration(slow?.milliseconds ?? 0)}. Ask for one more, and it is
      {Format.count(Math.round((slow?.milliseconds ?? 0) / (fast?.milliseconds ?? 1)))} times
      faster.
    </p>
  </Prose>
  <div class="column-wide">
    <ForkSign
      a={{ title: labels[0], isCode: true, facts: factsOf(fast) }}
      b={{ title: labels[1], isCode: true, facts: factsOf(slow) }}
    />
  </div>
  <Prose>
    <p>
      There are two sensible ways to run this. Postgres can use the index on
      <code>placed_at</code> to fetch the {Format.count(facts.matches)} recent orders and
      <span class="a">sort them</span> by id. Or it can
      <span class="b">walk through all orders</span> in id order, which is the order you asked for,
      skip the ones that are too old, and stop as soon as it has enough. The fewer rows you want,
      the sooner it can stop, so the cheaper the walk looks. Drag the limit:
    </p>
  </Prose>
  <div class="column-wide"><LimitFigure {facts} /></div>
  <Prose>
    <p>The two prices cross between {lastSlow} and {lastSlow + 1}. This comparison decides:</p>
  </Prose>
  <Recorded
    name="limit"
    height={26}
  >
    {#snippet children(pair)}
      <div class="column-wide">
        <DecidingLine
          {pair}
          functionName="compare_path_costs_fuzzily"
          line={199}
          before={5}
          after={11}
          {labels}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      There is nothing wrong with the comparison. The price of the walk is wrong. This is how
      Postgres works out what it costs to stop early:
    </p>
  </Prose>
  <Recorded
    name="limit"
    height={24}
  >
    {#snippet children(pair)}
      <div class="column-wide">
        <DecidingLine
          {pair}
          functionName="adjust_limit_rows_costs"
          line={3891}
          lastLine={3893}
          before={8}
          after={4}
          only="*total_cost"
          call={1}
          {labels}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      It takes the price of the full walk and charges for the share of the matches that you asked
      for. That is fair if the matches are spread evenly through the table. Here they are all at the
      end, because newer orders have higher ids, so the walk reads
      {Format.count(facts.firstMatch - 1)} orders before it sees the first one it can use. Nothing
      passed to this function says where the matches are.
    </p>
    <p>
      The number {lastSlow} is an accident of this table’s statistics, and running
      <code>ANALYZE</code> again could move it. The trap is general. It waits for any query that
      filters on one column, sorts by another and adds a <code>LIMIT</code>. If you have a slow one,
      try asking for more rows.
    </p>
  </Prose>
</Chapter>
