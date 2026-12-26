<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import { count } from '#lib/figures/Format.ts';
  import type { Topic, Verification } from './Verification.ts';

  const {
    topic,
    verification,
    guided = false,
  }: {
    readonly topic: Topic;
    readonly verification: Verification;
    readonly guided?: boolean;
  } = $props();

  const replay = $derived(verification.replay);
</script>

{#snippet run()}
  <h3>Is this really Postgres?</h3>
  <p>
    Yes. Running a query starts PostgreSQL 19.0 in this tab. The first run downloads about 9 MB of
    compressed code and sample data. Your query stays in the browser.
  </p>
  <p>
    A <strong>saved run</strong> was recorded ahead of time with the same build. A
    <strong>live run</strong> came from this tab. Play reads the recording, so replaying a DELETE
    won’t delete anything else.
  </p>
{/snippet}

{#snippet compiled()}
  <h3>How can I see the C if it’s compiled?</h3>
  <p>
    Think of a TypeScript build with source maps. You run the compiled code, and the map tells you
    where it came from. We also want to know which parts actually ran.
  </p>
  <p>
    Postgres is written in C. A compiler called Clang turns it into an intermediate form.
    <strong>LLVM</strong> is the toolkit that works on that form. During the build we add small
    recording calls to blocks of code, comparisons and assignments.
  </p>
  <p>
    Then we compile it all to <strong>WebAssembly</strong> (Wasm), a format browsers can run. When
    Postgres compares two numbers, the extra code can record both and point back to the line of C
    that did it.
  </p>
{/snippet}

{#snippet graph()}
  <h3>How do I read the graph?</h3>
  <p>
    Read from left to right. A block is a recorded function call. The blocks above it are calls it
    made. <strong>Width counts events.</strong> A wide block can mean lots of small steps that took
    very little time.
  </p>
  <p>
    Drag across the graph to visit an event. The colors mark the first calls that start each stage.
    Stages can overlap. A prepared query, for example, can still be choosing a plan after execution
    starts.
  </p>
  <p>
    <strong>Play</strong> follows the important steps. Use <strong>Next line</strong> to stay in the
    current function. Click a lit line number to revisit it. A <code>~</code> marks the last known
    location when an event has no line of its own.
  </p>
  <p>
    <strong>{guided ? 'Differences' : 'Diff'}</strong> looks for the same test giving opposite
    answers in two recordings. It shows a selection of matches. A difference may be the result of an
    earlier choice.
  </p>
{/snippet}

{#snippet time()}
  {#if guided}
    <h3>How long did each query take?</h3>
    <p>
      <strong>In this browser</strong> we run each LIMIT twice to warm up Postgres, then time it
      three times. You see the middle time. We leave the recorder off for those runs and turn it on
      for a separate run to capture the steps.
    </p>
    <p>
      <strong>Earlier timings</strong> come from the computer that built this demo. We ran each
      query nine times with recording off and kept the middle time. Choose
      <strong>Measure here</strong> to get your own numbers.
    </p>
    <p>
      In <strong>Your SQL</strong>, each statement runs once. We time and record the last statement.
      Recording adds work, so compare those times only with other runs in that editor.
    </p>
  {:else}
    <h3>Why are there two times?</h3>
    <p>
      Recording adds work. We time the example with the recorder off, then turn it on to capture the
      steps. Both times come from the browser’s clock. Downloads and playback are outside those
      times.
    </p>
    <p>
      For the first three examples we warm up twice, then show the middle of three timings. If you
      change the query beyond the guided example, Run both skips warm-ups on both sides. For the
      fifth and sixth executions, we rebuild the same history twice and time the last execution
      once. Running it an extra time would change the count.
    </p>
    <p>
      In <strong>Your SQL</strong> each statement runs once, so time includes recording. We record
      only the last statement of a script. An edited example can also get a separate timing on a
      fresh copy if the last statement is repeatable.
    </p>
  {/if}
  <p>
    Plans and row counts come from Postgres’ own <code>EXPLAIN</code> counters. Rows checked adds
    the rows a single scan kept and discarded. Open Plan for queries with multiple scans.
  </p>
  <p>
    Browser clocks round short times, sometimes to zero. A tab with one connection, limited memory
    and no network trip won’t predict your production latency.
  </p>
{/snippet}

<article>
  <section>
    {#if topic === 'time'}
      {@render time()}
    {:else if topic === 'graph'}
      {@render graph()}
    {:else}
      {@render run()}{@render compiled()}
    {/if}
  </section>
  {#if topic !== 'intro'}
    <details>
      <summary>How does Postgres run in a browser?<Icon name="down" /></summary>
      {@render run()}{@render compiled()}
    </details>
  {/if}
  {#if topic !== 'graph'}
    <details>
      <summary>Reading the graph and stepping through code<Icon name="down" /></summary>
      {@render graph()}
    </details>
  {/if}
  <details>
    <summary>Which steps can the recorder miss?<Icon name="down" /></summary>
    <p>
      The compiler can group several lines together. A highlight can point to the start of a block.
      Errors and jumps are harder to place. Some small helpers have no recording calls.
    </p>
    <p>
      We shorten repeated work after 24 visits in one call or 2,000 logged calls of a function. Near
      16 MB the log prioritizes code it hasn’t seen. Counters keep going. That’s why millions of
      calls can fit into a much shorter replay.
    </p>
  </details>
  <details>
    <summary>How did you check the results?<Icon name="down" /></summary>
    <p>
      We compiled the same source with a different compiler, GCC, for a regular computer. We used
      GCC’s own line counter, gcov, to compare which lines ran across {verification.queries} test
      queries. Each line is counted once per query where either build saw it.
    </p>
    <dl>
      <div>
        <dt>Agreed on whether a line ran</dt>
        <dd>{count(verification.agreed)} / {count(verification.seen)}</dd>
      </div>
      <div>
        <dt>Agreed on the exact number of visits</dt>
        <dd>{count(verification.counts)} / {count(verification.seen)}</dd>
      </div>
    </dl>
    <p>
      We also replayed the statements behind the original examples on both builds, ignoring reported
      planning time and peak memory.
    </p>
    <dl>
      <div>
        <dt>Matching replies</dt>
        <dd>{count(replay.sameReplies)} / {count(replay.statements)}</dd>
      </div>
      <div>
        <dt>Matching plans</dt>
        <dd>{count(replay.samePlans)} / {count(replay.plans)}</dd>
      </div>
    </dl>
    <p>
      Those checks cover the queries we tested. They don’t verify the order of every step or
      guarantee a match for arbitrary SQL.
    </p>
    <div class="links">
      <a
        href="/engine/check.json"
        target="_blank"
        rel="noreferrer"
      >
        Line counts ↗
      </a><a
        href="/engine/replay.json"
        target="_blank"
        rel="noreferrer"
      >
        Plan and reply checks ↗
      </a>
    </div>
  </details>
  {#if topic !== 'time'}
    <details>
      <summary>Measuring time and counting rows<Icon name="down" /></summary>
      {@render time()}
    </details>
  {/if}
  <details>
    <summary>Where did the shop come from?<Icon name="down" /></summary>
    <p>
      We generated 10,000 users and 100,000 orders with SQL and a fixed random seed. Dates advance
      nine minutes per order, IDs increase with time, and some customers buy much more than others.
      There are no real customer records.
    </p>
    <p>
      That shape matters. An index that’s a good shortcut for one shop can be a poor choice in
      another. Try a different filter, add an index or build your own data. Any cutoff here is
      specific to this shop and these settings.
    </p>
  </details>
  <div class="links">
    <a
      href="/postgresql-license.txt"
      target="_blank"
      rel="noreferrer"
    >
      PostgreSQL licence ↗
    </a><a
      href="/third-party-licenses.txt"
      target="_blank"
      rel="noreferrer"
    >
      Third-party licences ↗
    </a>
  </div>
</article>

<style>
  article {
    padding: 21px 26px 26px;
  }
  section,
  details[open] {
    padding-bottom: 20px;
  }
  details {
    border-top: 1px solid var(--rule);
  }
  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 15px;
    line-height: 1.35;
    gap: 12px;
    padding: 13px 0;
    font-weight: 600;
    cursor: pointer;
  }
  summary :global(svg) {
    color: var(--soft);
    flex: none;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary:hover,
  details[open] summary {
    color: var(--accent);
  }
  details[open] summary :global(svg) {
    transform: rotate(180deg);
  }
  h3 {
    font-size: 19px;
    line-height: 1.28;
    letter-spacing: -0.4px;
    font-weight: 630;
  }
  p + h3 {
    margin-top: 19px;
  }
  p {
    font-size: 15.5px;
    line-height: 1.5;
    color: var(--muted);
    margin-top: 10px;
  }
  summary + p {
    margin-top: 0;
  }
  strong {
    color: var(--ink);
    font-weight: 600;
  }
  code {
    color: var(--gold);
    font-size: 0.87em;
  }
  dl {
    margin: 12px 0;
    padding: 7px 13px;
    background: var(--base);
    border-radius: 8px;
    font-size: 14px;
  }
  dl div {
    display: flex;
    gap: 6px;
    justify-content: space-between;
    align-items: center;
    padding: 7px 0;
  }
  dd {
    font: 500 13px var(--mono);
    color: var(--a);
    white-space: nowrap;
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 20px;
    margin-top: 18px;
  }
  a {
    font-size: 14px;
    color: var(--accent);
  }
  a:hover {
    text-decoration: underline;
  }
  @media (max-width: 600px) {
    article {
      padding: 18px 20px;
    }
    p {
      font-size: 15px;
    }
    dl div {
      flex-direction: column;
      align-items: flex-start;
    }
  }
</style>
