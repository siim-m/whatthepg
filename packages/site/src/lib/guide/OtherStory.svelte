<script lang="ts">
  import { count, plural } from '#lib/figures/Format.ts';
  import type { Experiment } from '#lib/limit/Experiment.svelte.ts';
  import { ms, timeDifference } from '#lib/limit/Model.ts';
  import Outcome from '#lib/limit/Outcome.svelte';
  import ExampleQuery from './ExampleQuery.svelte';
  import { lookupFacts, pageFacts, sortedPages } from './Examples.ts';
  import LookupResult from './LookupResult.svelte';
  import People from './People.svelte';
  import Scene from './Scene.svelte';
  import SourceCheck from './SourceCheck.svelte';

  const { demo }: { readonly demo: Experiment } = $props();
  const decimal = $derived(demo.name === 'lookup');
  const start = $derived(demo.step === 'question');
  const first = $derived(demo.step === 'outcome');
  const proof = $derived(demo.step === 'final');
  const pair = $derived(demo.pair);
  const number = $derived(decimal && pair ? lookupFacts(pair) : undefined);
  const list = $derived(!decimal && pair ? pageFacts(pair) : undefined);
  const fixed = $derived(demo.fixed ? pageFacts(demo.fixed) : undefined);

  const times = $derived.by(() => {
    if (!number || !pair) return undefined;

    if (demo.saved && number.converted && number.id === '42')
      return [demo.lookup.whole.milliseconds, demo.lookup.decimal.milliseconds] as const;
    const [a, b] = pair;

    if (a.run.isLive && b.run.isLive && a.timing?.samples === 3 && b.timing?.samples === 3)
      return [a.timing.ms, b.timing.ms] as const;

    return undefined;
  });

  const difference = $derived(times && timeDifference(...times));

  const next = $derived.by(() => {
    if (start) return decimal ? 'Compare both lookups' : 'Get both pages';

    if (proof) return decimal ? 'Back to the lookup' : 'Back to the pages';

    if (decimal) {
      if (first) return number?.converted ? 'Why the difference?' : 'Try another ID';

      return 'Try another ID';
    }

    if (first) return 'How do I fix it?';

    return fixed ? 'Edit the fixed query' : 'Run with a tie-breaker';
  });

  const forward = () => {
    if (start) void demo.compare();
    else if (proof) demo.back();
    else if (decimal && first && !number?.converted) demo.go('question');
    else if (first) demo.go(decimal ? 'orders' : 'challenge');
    else if (decimal) demo.go('question');
    else if (fixed) demo.write(sortedPages[1]);
    else void demo.tryChallenge();
  };
</script>

<Scene
  {demo}
  action={next}
  onaction={forward}
  disabled={start && decimal && !demo.validId}
>
  {#snippet copy()}
    {#if start && decimal}
      <h1 tabindex="-1">Can a <span>decimal point</span> change a lookup?</h1>
      <p>
        Find one order by its ID. Run the same query again with a decimal point and a zero. Do both
        lookups take the same amount of work?
      </p>
    {:else if start}
      <h1 tabindex="-1">Why is the same person on <span>both pages?</span></h1>
      <p>
        Sort the shop’s customers by country. Ask for the first ten, then skip ten and ask for the
        next ten.
      </p>
    {:else if proof && decimal}
      <h1 tabindex="-1">Does the ID need <span>converting?</span></h1>
      <p>
        Postgres uses numbers to identify types. <code>23</code> means integer and
        <code>1700</code> means decimal.
      </p>
      <p>
        This line compares the ID column’s type with the type required for the comparison.
        <code>!=</code> means “different”.
      </p>
    {:else if proof}
      <h1 tabindex="-1">One difference shows up at <span>row 21.</span></h1>
      <p>
        Page one needs 10 rows. Page two needs 20, including the 10 it skips. Postgres checks if it
        holds more than twice that many.
      </p>
      <p>This test helps it choose how to sort. Tied people can change places.</p>
    {:else if number && first}
      {#if demo.saved}<span class="origin">Saved example</span>{/if}
      {#if difference}
        <h1
          tabindex="-1"
          class="measured"
        >
          With {demo.labels[difference.faster]}, it took
          <span class={difference.faster === 0 ? 'first' : 'second'}>
            {ms(difference.delta)} less.
          </span>
        </h1>
      {:else if times}
        <h1 tabindex="-1">Both took about <span>the same time.</span></h1>
      {:else}
        <h1 tabindex="-1">How many orders did Postgres check?</h1>
      {/if}
      {#if number.converted && number.right.checked !== undefined}
        <p>
          Both found order <strong>#{number.id}</strong>. With the whole number, Postgres checked
          one order. With the decimal, it checked <strong>{count(number.right.checked)}</strong>.
        </p>
      {:else}
        <p>
          These results differ from the original example. Inspect the runs to see the choices
          Postgres made.
        </p>
      {/if}
    {:else if number}
      <h1 tabindex="-1">The index holds <span>whole numbers.</span></h1>
      <p>
        An index is a sorted list of IDs. Postgres can look up
        <code>{demo.submitted}</code> directly.
      </p>
      <p>
        For <code>{demo.submitted}.0</code>, Postgres converts each ID to a decimal to compare it.
        Here it reads the whole table.
      </p>
    {:else if list && first}
      {#if list.repeated.size}
        <h1 tabindex="-1">
          {list.total} rows. Only <span class="first">{list.unique} people.</span>
        </h1>
        <p>
          <strong>{plural(list.repeated.size, 'ID repeats', 'IDs repeat')}.</strong>
          {list.country ? 'Everyone shown is from ' + list.country + '.' : ''}
          Sorting by country leaves their order up to Postgres.
        </p>
      {:else}
        <h1 tabindex="-1">No one repeated <span>this time.</span></h1>
        <p>
          Each page runs its own query. People from the same country tie, so their order can change.
        </p>
      {/if}
    {:else if list && !fixed}
      <h1 tabindex="-1">Give each tie a <span>clear winner.</span></h1>
      <p>
        Ask Postgres to sort by country first, then by ID. Every customer has a unique ID, so no two
        people tie.
      </p>
      <p>Run both pages again on the same data.</p>
    {:else if fixed}
      {#if fixed.repeated.size === 0}
        <h1 tabindex="-1">{fixed.total} rows. <span>{fixed.unique} people.</span></h1>
        <p>
          Both queries now sort ties by ID. Adding a customer between requests can still shift the
          pages.
        </p>
      {:else}
        <h1 tabindex="-1">
          {plural(fixed.repeated.size, 'ID', 'IDs')} still <span>on both pages.</span>
        </h1>
        <p>Inspect the returned rows before drawing a conclusion.</p>
      {/if}
    {/if}
  {/snippet}
  {#snippet figure()}
    {#if start || (!decimal && !first && !fixed && !proof)}
      <ExampleQuery
        {demo}
        fixing={!start}
      />
    {:else if proof}
      <SourceCheck {demo} />
    {:else if decimal && first}
      <Outcome
        {demo}
        {times}
      />
    {:else if number}
      <LookupResult
        {demo}
        {number}
      />
    {:else if list}
      <People
        {demo}
        facts={first ? list : (fixed ?? list)}
        stable={!first}
      />
    {/if}
  {/snippet}
  {#snippet more()}
    {#if proof}
      <button
        class="text-link"
        disabled={demo.busy}
        onclick={() => demo.write(pair?.[demo.side].sql)}
      >
        {decimal ? 'Edit the decimal query' : 'Edit page two'}
      </button>
    {:else if fixed && !first}
      <a
        class="text-link"
        href="./"
      >
        More examples
      </a>
    {:else if !start}
      <button
        class="text-link"
        disabled={demo.busy}
        onclick={() => demo.go('final')}
      >
        See the C code
      </button>
    {/if}
  {/snippet}
</Scene>
