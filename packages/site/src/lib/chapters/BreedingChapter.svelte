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
</script>

<Chapter
  id="breeding"
  title="The twelfth table"
>
  <Prose>
    <p>
      Item 42 is in a box. The box is on a shelf, the shelf is in a room, and so on outwards, with a
      table for each. When a query joins several tables, Postgres has to pick an order to join them
      in. It does that by working out the best order for every combination that makes sense. Ask how
      far out you like:
    </p>
  </Prose>
  <div class="column-wide"><BreedingFigure {facts} /></div>
  <Prose>
    <p>
      Up to the country, {Format.count(before?.pairs ?? 0)} joins get looked at. Add the continent
      and it is {Format.count(after?.pairs ?? 0)}, and planning takes
      {Format.count(Math.round((after?.milliseconds ?? 0) / (before?.milliseconds ?? 1)))} times as
      long. The number of possible orders grows quickly, and at twelve tables Postgres stops
      searching.
    </p>
  </Prose>
  <Recorded
    name="breeding"
    height={26}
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
      <code>geqo</code> is short for genetic query optimization. Postgres shuffles the tables into
      250 random orders, prices a complete plan for each, picks two of the better ones as parents
      and splices them into a child. A child that beats the worst plan in the pool takes its place.
      After 250 generations the best one is your plan. It has worked like this since the 1990s, and
      it is on by default.
    </p>
    <p>
      The random numbers start from a fixed seed, so the same query always gets the same plan, lucky
      or not. This one came out at {after?.cost.toFixed(2)}, where searching every order finds
      {facts.searchedCost.toFixed(2)}. For a chain of tables like this, breeding is slower and
      worse. For other shapes it is a rescue: when many tables all join on one key, a full search
      takes seconds and hundreds of megabytes. The limit is a setting, <code>geqo_threshold</code>,
      and it only sees tables that Postgres is free to reorder. With explicit <code>JOIN</code>s
      that is eight at a time.
    </p>
  </Prose>
</Chapter>
