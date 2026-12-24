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
      shop, so the answer is always empty, and it comes back in about a millisecond. It is a
      prepared statement, which most database drivers use without telling you. Run it a few more
      times.
    </p>
  </Prose>
  <div class="column-wide"><SixthFigure {facts} /></div>
  <Prose>
    <p>
      Nothing changed between the fifth run and the sixth. Not the query, the value or the data.
      What changed is a counter.
    </p>
  </Prose>
  <Recorded
    name="sixth"
    height={28}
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
      that must work for any value may be worse than one made for yours. So Postgres makes a plan
      for your exact value five times, and then considers a general one. Why five? The comment above
      the line is honest about it.
    </p>
    <p>
      For <code>'cancelled'</code> the tailored plan was perfect. Postgres keeps a list of common
      statuses, didn’t find this one on it, and went to the index on <code>status</code>, which is
      empty at that spot. The general plan can’t know the value. It assumes that each of the five
      statuses it has seen covers a fifth of the table, and that walking back from the newest order
      will turn up ten matches almost at once. It prices that at {sixth?.estimate.toFixed(2)},
      against {fifth?.estimate.toFixed(2)} for the tailored plan plus a fee for planning. So it
      walks, never finds ten, and reads all {Format.count(sixth?.pages ?? 0)} pages.
    </p>
    <p>
      It also never learns. Postgres compares what the two plans were expected to cost, and how long
      they took doesn’t come into it. The slow plan stays until the statement is prepared again,
      which for a pooled connection can be days. If a query is fast in your console and slow in your
      app, try
      <code>SET plan_cache_mode = force_custom_plan</code>.
    </p>
  </Prose>
</Chapter>
