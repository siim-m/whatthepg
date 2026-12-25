<script lang="ts">
  import Chapter from '#lib/figures/Chapter.svelte';
  import DecidingLine from '#lib/figures/DecidingLine.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import Prose from '#lib/figures/Prose.svelte';
  import Recorded from '#lib/figures/Recorded.svelte';
  import SixthFigure from './SixthFigure.svelte';
  import type * as SixthRun from './SixthRun.ts';

  const { facts }: { readonly facts: SixthRun.Facts } = $props();

  const fifth = $derived(facts.executions[4]);
  const sixth = $derived(facts.executions[5]);
</script>

<Chapter
  id="sixth"
  title="The sixth time you run it"
>
  <Prose>
    <p>
      This one asks for the ten latest cancelled orders. No order has ever been cancelled in this
      shop, so the answer is always empty, and Postgres has to look at only
      {Format.plural(fifth?.pages ?? 0, 'page', 'pages')} to find that out. It is a prepared
      statement, which many database drivers create without telling you. Run it a few more times.
    </p>
  </Prose>
  <div class="column-wide"><SixthFigure {facts} /></div>
  <Prose>
    <p>
      The query, the value and the data are the same in the sixth run as in the fifth. What changed
      is a counter that Postgres keeps for each prepared statement.
    </p>
  </Prose>
  <Recorded
    name="sixth"
    height={{ phone: 55, tablet: 33, desktop: 33 }}
  >
    {#snippet children(pair)}
      <div class="column-wide">
        <DecidingLine
          {pair}
          functionName="choose_custom_plan"
          line={1212}
          before={1}
          after={18}
          labels={['Fifth run', 'Sixth run']}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      Planning takes time, and a prepared statement could be planned once and reused. But a plan
      that has to work for any value can be worse than one made for yours. So Postgres makes a plan
      for your exact value five times, and then considers a general one. Why five? The comment above
      the line says it is arbitrary.
    </p>
    <p>
      For <code>'cancelled'</code> the tailored plan was the right one. Postgres keeps a list of the
      most common statuses. Those on it already account for all orders, and this one isn’t there, so
      it expected next to no rows. It went to the index on <code>status</code>, which has no entry
      for it. The general plan is made without knowing the value. It assumes that all
      {Format.count(facts.statuses)} statuses are equally common, and that walking back from the
      newest order will turn up ten matches almost at once. Postgres prices that at
      {sixth?.estimate.toFixed(2)}, against {fifth?.estimate.toFixed(2)} for the tailored plan plus
      a fee for planning. So it walks, never finds ten, and ends up reading the whole table and the
      whole index on <code>placed_at</code>, {Format.count(sixth?.pages ?? 0)} pages.
    </p>
    <p>
      Postgres doesn’t learn from this. It compares what the two plans were expected to cost, and
      how long they took doesn’t come into it. Left alone, the slow plan stays for as long as the
      connection keeps the statement, and connections in a pool can live for days.
      <code>ANALYZE</code> can make Postgres plan it again, but it still doesn’t know the value, and
      in this shop it comes back with the same slow plan.
    </p>
    <p>
      If a query is fast in your console and slow in your app, try
      <code>SET plan_cache_mode = force_custom_plan</code> on the app’s connections. Then every run
      gets a plan of its own.
    </p>
  </Prose>
</Chapter>
