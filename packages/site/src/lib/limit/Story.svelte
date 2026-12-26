<script lang="ts">
  import { workOf } from '#lib/debugger/Execution.ts';
  import { count } from '#lib/figures/Format.ts';
  import Reverse from '#lib/guide/Reverse.svelte';
  import Scene from '#lib/guide/Scene.svelte';
  import { scans } from '#lib/run/Look.ts';
  import Decision from './Decision.svelte';
  import type { Experiment } from './Experiment.svelte.ts';
  import { ms, newestFirst } from './Model.ts';
  import Orders from './Orders.svelte';
  import Outcome from './Outcome.svelte';
  import Query from './Query.svelte';

  const { demo }: { readonly demo: Experiment } = $props();
  const report = $derived(demo.report);
  const step = $derived(demo.step);
  const switched = $derived(demo.reversed && workOf(demo.reversed.run));

  const backwards = $derived(
    demo.reversed && scans(demo.reversed.run)[0]?.['Scan Direction'] === 'Backward'
  );

  const next = $derived.by(() => {
    if (step === 'question') return 'Compare 33 and 34';

    if (step === 'outcome') {
      if (!report?.classic) return 'Try another LIMIT';

      return report.difference?.faster === 1 ? 'Why was 33 slower?' : 'How did it find the orders?';
    }

    if (step === 'orders') return 'Why start with old orders?';

    if (step === 'costs' || step === 'final') return 'Try the other direction';

    if (step === 'challenge' && !switched) return 'Run newest first';

    return 'Try another LIMIT';
  });

  const forward = () => {
    if (step === 'question') void demo.compare();
    else if (step === 'outcome' && !report?.classic) demo.go('try');
    else if (step === 'outcome') demo.go('orders');
    else if (step === 'orders') demo.go('costs');
    else if (step === 'costs' || step === 'final') demo.go('challenge');
    else if (!switched) void demo.tryChallenge();
    else demo.go('try');
  };
</script>

<Scene
  {demo}
  action={next}
  onaction={forward}
>
  {#snippet copy()}
    {#if step === 'question'}
      <h1 tabindex="-1">Can asking for <span>one more row</span> make a query faster?</h1>
      <p>
        Find recent orders in a shop with {count(demo.sample.orders)} orders, oldest first. Change
        only how many you ask for.
      </p>
    {:else if step === 'outcome' && report}
      {#if report.saved}<span class="origin">Saved example</span>{/if}
      {#if report.times && report.difference}
        <h1
          class="measured"
          tabindex="-1"
        >
          LIMIT {report.difference.faster === 0 ? 33 : 34} took
          <span class={report.difference.faster === 0 ? 'first' : 'second'}>
            {ms(report.difference.delta)} less.
          </span>
        </h1>
      {:else if report.times}
        <h1 tabindex="-1">Both took about <span>the same time.</span></h1>
      {:else if report.gap && report.gap > 0}
        <h1 tabindex="-1">LIMIT 34 checked <span>{count(report.gap)} fewer orders.</span></h1>
      {:else}
        <h1 tabindex="-1">How many orders did Postgres check?</h1>
      {/if}
      {#if report.classic}
        <p>
          Postgres looked through almost every order to find 33 matches. Ask for 34 and it skips
          straight to the recent ones.
        </p>
        {#if report.difference?.faster === 0}
          <p>Checking fewer orders took longer this time. Timings can vary between runs.</p>
        {/if}
      {:else}
        <p>
          This run took a different route from the original example. The results here come from your
          run.
        </p>
      {/if}
    {:else if step === 'orders' && report}
      <h1 tabindex="-1">
        LIMIT 33 read <span class="first">{count(report.first - 1)} old orders</span> first.
      </h1>
      <p>
        It started at the lowest ID. All the recent orders were at the other end. LIMIT 34 used the
        date to skip straight to them.
      </p>
      <p>
        The steps Postgres chooses to find your rows are called a
        <a
          class="learn"
          href="how-it-works#planner"
        >
          query plan
        </a>.
      </p>
    {:else if step === 'costs' && report}
      <h1 tabindex="-1">Postgres expected to <span>stop early.</span></h1>
      {#if report.estimate && report.expected}
        <p>
          Postgres estimated {count(report.estimate)} matches. At an even spread, it would find 33
          after checking about <strong>{count(report.expected)}</strong> orders. It actually checked
          <strong>{count(report.left.checked ?? 0)}</strong>.
        </p>
      {/if}
      <p>
        Before running the query, Postgres scores both plans. The ID search looks cheap for 33 rows.
        At 34, sorting the matches from the date index looks cheaper.
      </p>
    {:else if step === 'final' && demo.proof && report}
      {#if demo.side === 1}
        <h1 tabindex="-1">The choice came down to <span>line {demo.proof.final.line}.</span></h1>
        <p>For LIMIT 34, does the date plan cost less?</p>
        <p>
          <code class="second">path1</code> finds orders by date and sorts them.
          <code class="first">path2</code> reads in ID order.
        </p>
      {:else}
        <h1 tabindex="-1">At <span class="first">33</span>, the date plan drops out early.</h1>
        <p>
          Postgres expects the ID plan to start sooner. Does the date plan also cost over 1% more?
        </p>
        <p>The code calls this margin <code>fuzz_factor</code>.</p>
      {/if}
    {:else if step === 'challenge'}
      {#if
        backwards &&
        switched?.checked === 33 &&
        switched.returned === 33 &&
        switched.method === 'ID index'
      }
        <h1 tabindex="-1">This time it checked <span>{count(switched.checked)} orders.</span></h1>
        <p>
          Postgres read the same index backwards. The first {switched.returned} orders all matched.
        </p>
        <p>It did less work, but you get different orders.</p>
      {:else if switched}
        <h1 tabindex="-1">Postgres used a <span>different plan.</span></h1>
        <p>Open the two runs to see the steps it chose for this data.</p>
      {:else}
        <h1 tabindex="-1">What if we start with the <span>newest?</span></h1>
        <p>
          Keep the date filter and LIMIT 33. Add <code>DESC</code> to ask for the highest IDs first.
        </p>
        <p>How many orders will Postgres have to check this time?</p>
      {/if}
    {/if}
  {/snippet}
  {#snippet figure()}
    {#if step === 'question'}
      <Query {demo} />
    {:else if step === 'outcome' && report}
      <Outcome
        {demo}
        times={report.times}
      />
    {:else if step === 'orders' && report}
      <Orders
        {demo}
        {report}
      />
    {:else if step === 'challenge' && report}
      <Reverse
        {demo}
        {report}
      />
    {:else}
      <Decision
        {demo}
        final={step === 'final'}
      />
    {/if}
  {/snippet}
  {#snippet more()}
    {#if step === 'costs' && demo.proof}
      <button
        class="text-link"
        onclick={() => demo.go('final')}
      >
        See the C code
      </button>
    {:else if step === 'final'}
      <button
        class="text-link"
        disabled={demo.busy}
        onclick={() => demo.go('try')}
      >
        Try another LIMIT
      </button>
    {:else if step === 'challenge' && switched}
      <button
        class="text-link"
        onclick={() => demo.write(newestFirst)}
      >
        Edit this query
      </button>
    {:else if step === 'challenge'}
      <button
        class="text-link"
        disabled={demo.busy}
        onclick={() => demo.go('try')}
      >
        Try another LIMIT
      </button>
    {/if}
  {/snippet}
</Scene>
