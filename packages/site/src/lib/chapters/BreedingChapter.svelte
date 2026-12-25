<script lang="ts">
  import Chapter from '#lib/figures/Chapter.svelte';
  import DecidingLine from '#lib/figures/DecidingLine.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import Prose from '#lib/figures/Prose.svelte';
  import Recorded from '#lib/figures/Recorded.svelte';
  import type * as Breeding from './Breeding.ts';
  import BreedingFigure from './BreedingFigure.svelte';

  const { facts }: { readonly facts: Breeding.Facts } = $props();

  const at = (tables: number): Breeding.Point | undefined =>
    facts.points.find((point) => point.tables === tables);

  const before = $derived(at(facts.threshold - 1));
  const after = $derived(at(facts.threshold));
  const searched = $derived(facts.litters[0]?.searched);
</script>

<Chapter
  id="breeding"
  title="The twelfth table"
>
  <Prose>
    <p>
      Item 42 is in a box. The box is on a shelf, the shelf is in a room, and so on outwards, with a
      table for each. When a query joins several tables, Postgres has to pick an order to join them
      in. It finds the cheapest way to join every two that a condition connects, then every three,
      and so on. Ask how far out you like:
    </p>
  </Prose>
  <div class="column-wide"><BreedingFigure {facts} /></div>
  <Prose>
    <p>
      Up to the country, Postgres considers {Format.count(before?.pairs ?? 0)} joins. Add the
      continent and it is {Format.count(after?.pairs ?? 0)}, and planning takes
      {Format.count(Math.round((after?.milliseconds ?? 0) / (before?.milliseconds ?? 1)))} times as
      long. The same full search would have taken {Format.count(searched?.pairs ?? 0)} joins, but
      with twelve tables Postgres doesn’t do one any more:
    </p>
  </Prose>
  <Recorded
    name="breeding"
    height={{ phone: 52, tablet: 32, desktop: 32 }}
  >
    {#snippet children(pair)}
      <div class="column-wide">
        <DecidingLine
          {pair}
          functionName="make_rel_from_joinlist"
          line={3924}
          before={14}
          after={4}
          labels={[`${facts.threshold - 1} tables`, `${facts.threshold} tables`]}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      <code>geqo</code> is short for genetic query optimization. Postgres puts the tables into 250
      random orders and prices a complete plan for each. It picks two as parents, the cheaper the
      likelier, and splices them into a child. A child that is at least as good as the worst plan in
      the pool takes its place. After 250 generations the best one is your plan. Every plan is
      priced from scratch, so the same joins come up again and again,
      {Format.count(after?.pairs ?? 0)} in all. Postgres has done this since the 1990s, and it is on
      by default.
    </p>
    <p>
      The random numbers start from a fixed seed, so planning the same query again gives the same
      plan, lucky or not, as long as the statistics stay the same. This one came out at a cost of
      {after?.cost.toFixed(2)}, where a full search finds {searched?.cost.toFixed(2)}. For a chain
      of tables like this, breeding is slower and usually worse. For other shapes it is a rescue.
      When twelve tables all meet on the same key, planning takes
      {Format.duration(facts.star.searched)} here with a full search and
      {Format.duration(facts.star.bred)} with breeding.
    </p>
    <p>
      The limit is a setting, <code>geqo_threshold</code>, and it only counts tables that Postgres
      is free to reorder. With explicit <code>JOIN</code>s that is at most eight at a time, the
      default of <code>join_collapse_limit</code>, so those are searched. But past eight tables, the
      order you write them in matters.
    </p>
  </Prose>
</Chapter>
