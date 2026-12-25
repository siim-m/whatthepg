<script lang="ts">
  import Chapter from '#lib/figures/Chapter.svelte';
  import DecidingLine from '#lib/figures/DecidingLine.svelte';
  import ForkSign from '#lib/figures/ForkSign.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import Prose from '#lib/figures/Prose.svelte';
  import Recorded from '#lib/figures/Recorded.svelte';
  import * as LimitCliff from './LimitCliff.ts';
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
      You want the orders placed since 8&nbsp;September 2025, sorted by id. There are
      {Format.count(facts.matches)} of them and you only need a screenful, so you add a
      <code>LIMIT</code>. Ask for {lastSlow} rows and it takes
      {Format.duration(slow?.milliseconds ?? 0)}. Ask for {lastSlow + 1} and it takes
      {Format.duration(fast?.milliseconds ?? 0)}.
    </p>
  </Prose>
  <div class="column-wide">
    <ForkSign
      shared={LimitCliff.sql}
      a={{ title: labels[0], isCode: true, facts: factsOf(fast) }}
      b={{ title: labels[1], isCode: true, facts: factsOf(slow) }}
    />
  </div>
  <Prose>
    <p>
      There are two sensible ways to run this. Postgres can use the index on
      <code>placed_at</code> to fetch the {Format.count(facts.matches)} recent orders and
      <span class="a">sort them</span> by id. Or it can
      <span class="b">walk through all orders</span> in the order of their ids, skip the ones that
      are too old, and stop as soon as it has enough. The fewer rows you want, the sooner it can
      stop, so the cheaper the walk looks. Drag the limit:
    </p>
  </Prose>
  <div class="column-wide"><LimitFigure {facts} /></div>
  <Prose>
    <p>
      The two prices cross between {lastSlow} and {lastSlow + 1}, and this is the line where the
      runs part. <code>path1</code> is the walk and <code>path2</code> is the sort. A difference of
      up to 1% doesn’t count, so Postgres adds that much to the price of the sort first. That is why
      its {fast?.sort.toFixed(2)} shows up as {((fast?.sort ?? 0) * LimitCliff.fuzz).toFixed(2)}:
    </p>
  </Prose>
  <Recorded
    name="limit"
    height={{ phone: 37, tablet: 29, desktop: 29 }}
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
      For {lastSlow} rows, the walk is cheaper in total and also starts sooner, so the sort is
      dropped. For {lastSlow + 1} rows the walk still starts sooner, but costs more in total.
      Postgres calls the two different and keeps both. Then it takes the one with the lower total,
      the sort.
    </p>
    <p>
      The comparison is right. The price of the walk is wrong. This is how Postgres works out what
      it costs to stop early:
    </p>
  </Prose>
  <Recorded
    name="limit"
    height={{ phone: 33, tablet: 27, desktop: 27 }}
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
      for. That is fair if the matches are spread evenly along the walk. Here they are all at the
      end, because newer orders have higher ids, so the walk reads
      {Format.count(facts.firstMatch - 1)} orders before it sees the first one it can use. Nothing
      passed to this function says where the matches are.
    </p>
    <p>
      The number {lastSlow} is an accident of this table’s statistics, and running
      <code>ANALYZE</code> again could move it. The trap is wider than this table. You can fall into
      it when you filter on one column, sort by another that has an index and add a
      <code>LIMIT</code>, if the rows you want sit at the far end of that index.
    </p>
    <p>
      If you have a slow one, see whether it gets faster when you ask for more rows. To avoid the
      walk, write <code class="whitespace-nowrap">ORDER BY id + 0</code>. Adding 0 changes nothing,
      but Postgres doesn’t work that out. The index is on <code>id</code>, you ask for the order of
      <code class="whitespace-nowrap">id + 0</code>, and those don’t match, so it has to sort. For a
      timestamp, add <code class="whitespace-nowrap">interval '0'</code> instead of <code>0</code>.
    </p>
  </Prose>
</Chapter>
