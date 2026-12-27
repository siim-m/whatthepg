<script lang="ts">
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import { count } from '#lib/figures/Format.ts';
  import BuildDiagram from '#lib/guide/BuildDiagram.svelte';
  import ExampleSQL from '#lib/guide/ExampleSQL.svelte';
  import Metadata from '#lib/guide/Metadata.svelte';
  import RecordedCalls from '#lib/guide/RecordedCalls.svelte';
  import { getSession } from '#lib/guide/Session.svelte.ts';
  import TopBar from '#lib/guide/TopBar.svelte';
  import CostExpression from '#lib/limit/CostExpression.svelte';
  import '#lib/limit/limit.css';
  import { liveLimit } from '#lib/limit/Model.ts';

  const { data } = $props();
  let ready = $state(false);
  const session = getSession();
  const example = $derived(data.sample);
  const check = $derived(data.verification);
  let returned = $state(false);
  let active = $state('');
  const step = $derived(returned && example.exit ? example.exit : example);

  const openExplain = () => {
    const sql = 'EXPLAIN ANALYZE\n' + liveLimit(33);
    session.prepareTrace({
      preset: 'sql',
      sql: [sql, sql],
      fromStory: { slug: 'how-it-works', title: 'How it works' },
    });
    void goto('trace?mode=single');
  };

  const sections = [
    ['browser', 'Postgres in a tab'],
    ['planner', 'Choosing a plan'],
    ['source', 'From C to a recording'],
    ['recording', 'Reading the graph'],
    ['timing', 'Measuring time'],
    ['verification', 'Checking the results'],
    ['shop', 'The sample data'],
  ] as const;

  onMount(() => {
    ready = true;
    const anchors = sections.map(([id]) => document.getElementById(id));

    const trackSection = () => {
      const bottom =
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;

      const reading = anchors.findLast(
        (anchor) => anchor && anchor.getBoundingClientRect().top <= 90
      );

      active = bottom ? 'shop' : (reading?.id ?? '');
    };

    trackSection();
    window.addEventListener('scroll', trackSection, { passive: true });

    return () => window.removeEventListener('scroll', trackSection);
  });

  const stats = $derived([
    ['Matching replies', check.replay.sameReplies, check.replay.statements],
    ['Matching plans', check.replay.samePlans, check.replay.plans],
    ['Agree the line ran', check.agreed, check.seen],
    ['Same number of visits', check.counts, check.seen],
  ] as const);
</script>

<Metadata
  address={data.address}
  path="how-it-works"
  title="How PostgreSQL runs in your browser and traces a query · What the PG?"
  description="Follow a real SQL query through PostgreSQL 19. Learn how the planner picks an index, how WebAssembly records a C comparison, and how to check the evidence."
/>
<div
  class="studio site-page lesson"
  data-ready={ready ? '' : undefined}
>
  <TopBar current="how-it-works" />
  <main>
    <aside>
      <nav aria-label="On this page">
        <h2>How it works</h2>
        {#each sections as [id, title] (id)}
          <a
            href={'#' + id}
            aria-current={active === id ? 'location' : undefined}
          >
            {title}
          </a>
        {/each}
        <a
          class="try"
          href="limit"
        >
          Run the example
          <Icon
            name="arrow"
            size={16}
          />
        </a>
      </nav>
    </aside>
    <article>
      <h1>How can you see inside <span>Postgres?</span></h1>
      <p class="lead">
        Start with one query. Ask for the first 34 orders since September 8. Why does Postgres use a
        different index if you ask for 33?
      </p>
      <figure class="intro">
        <div class="query"><ExampleSQL sql={example.sql} /></div>
        <figcaption>
          We’ll follow a saved run.
          <a href="limit">
            Try the same query here
            <Icon
              name="arrow"
              size={15}
            />
          </a>
        </figcaption>
      </figure>
      <details class="contents">
        <summary>
          On this page
          <Icon
            name="down"
            size={18}
          />
        </summary>
        <nav aria-label="Jump to a section">
          {#each sections as [id, title] (id)}<a href={'#' + id}>{title}</a>{/each}
        </nav>
      </details>

      <section id="browser">
        <h2>Where does the query run?</h2>
        <p>
          Right here. The first time you run SQL, your browser downloads a copy of PostgreSQL 19.0
          and a sample database. Together they’re about 9 MB compressed.
        </p>
        <p>
          Postgres is written in C. A compiler turns it into
          <a href="https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts">
            WebAssembly
          </a>, a format browsers can execute. You might see it shortened to <strong>Wasm</strong>.
        </p>
        <p>
          The page sends your SQL to a <strong>worker</strong>, a background task in this tab. The
          worker runs Postgres in single-user mode and sends the results back to the page.
        </p>
        <p>
          Your SQL stays in the browser. The site fetches files as you explore, including the C code
          you open. Reloading the page clears your database changes.
        </p>
      </section>

      <section id="planner">
        <h2>How does Postgres pick a plan?</h2>
        <p>
          Your query says which rows you want. A <strong>query plan</strong> is the set of steps
          Postgres chooses to get them.
        </p>
        <p>
          The <code>orders</code> table has two useful indexes. Think of an index as a sorted list
          of values, each pointing to a row.
        </p>
        <dl class="routes">
          <div>
            <dt class="first">By ID</dt>
            <dd>
              Start with the smallest ID. Check each order’s date. Stop as soon as enough match. The
              rows are already in the right order.
            </dd>
          </div>
          <div>
            <dt class="second">By date</dt>
            <dd>
              Skip to September 8. Find all {count(example.matches)} matching orders, then sort by
              ID and take the first few.
            </dd>
          </div>
        </dl>
        <p>
          Before running the query, Postgres uses statistics about the table to estimate the work
          for each option. The part that does this is called the <strong>planner</strong>.
        </p>
        <p>
          It estimated {count(example.estimate)} matches among {count(data.shop.orders)} orders. If
          matches were evenly spread through the IDs, it could find 33 by checking about
          {count(example.expected)} orders.
        </p>
        <figure class="estimate">
          <h3>Orders checked for LIMIT 33</h3>
          <div class="legend">If evenly spread <strong>≈ {count(example.expected)}</strong></div>
          <div class="track">
            <div style:width={(100 * example.expected) / data.shop.orders + '%'}></div>
          </div>
          <div class="legend">
            Actual ID search <strong class="first">{count(example.checked)}</strong>
          </div>
          <div class="track">
            <div
              class="actual"
              style:width={(100 * example.checked) / data.shop.orders + '%'}
            ></div>
          </div>
          <figcaption>
            We calculated the first bar from the planner’s estimate. The second comes from the
            actual scan.
          </figcaption>
        </figure>
        <p>
          In this table, every newer order gets a higher ID. The first match is at ID
          {count(data.shop.firstMatch)}. The estimate misses where the matches are.
        </p>
        <p>
          Asking for one more match raises the estimated cost of reading in ID order. The date
          search already finds every match. Its score barely changes.
        </p>
        <p>
          At 34, the date search looks cheaper and wins.
          <strong>34 is specific to this table and these settings.</strong> Other data or indexes
          can move the switch or remove it.
        </p>
        <details>
          <summary>How do I check a query in my app? <Icon name="down" /></summary>
          <p>
            Start with <code>EXPLAIN</code> in front of your SQL to see the proposed plan and its
            estimated costs. Cost scores let Postgres compare alternatives. They don’t translate
            into milliseconds.
          </p>
          <p>
            <code>EXPLAIN ANALYZE</code> actually runs the query. Use it with a read-only query on
            test data. Look for large differences between estimated and actual rows, and for rows
            removed by a filter.
          </p>
          <p>
            Try it on this table. Look for <code>Rows Removed by Filter</code>. At LIMIT 33,
            Postgres passed over {count(example.checked - 33)} old orders. Change 33 to 34 and look
            for the new index name.
          </p>
          <button
            class="explain"
            onclick={openExplain}
          >
            Open EXPLAIN in SQL Tracer
            <Icon
              name="arrow"
              size={17}
            />
          </button>
          {#if session.desk.empty || session.desk.edited}
            <p>
              This will use your current Single query database. The example needs the original
              sample tables.
            </p>
          {/if}
          <a href="https://www.postgresql.org/docs/19/using-explain.html">
            PostgreSQL’s guide to EXPLAIN ↗
          </a>
        </details>
      </section>

      <section id="source">
        <h2>How can compiled code point to a line of C?</h2>
        <p>
          If you’ve used a TypeScript source map, you’ve seen half the idea. Your browser runs
          JavaScript, but a debugger can show you the TypeScript it came from.
        </p>
        <p>
          A map tells us where an instruction came from. To find out whether it ran and which values
          it compared, we add small recording calls during compilation.
        </p>
        <BuildDiagram />
        <p>
          Clang is the compiler that reads the C. It produces an intermediate form of the program.
          <strong>LLVM</strong> is the toolkit that lets us work with those instructions before they
          become WebAssembly.
        </p>
        <p>
          We give each recording point a number. The build keeps a separate map connecting that
          number to a function, file and line. During a run, the extra calls write events into
          memory.
        </p>
        <p>
          Here’s one of those events from LIMIT 34. In this function,
          <code class="second">path1</code> means finding orders by date and sorting them.
          <code class="first">path2</code> means reading them in ID order. The numbers are estimated
          costs, rounded for display.
        </p>
        <figure
          class="source"
          id="decision"
        >
          <div class="filename">
            {#each example.file.split('/') as segment, i (i)}{#if i}/{/if}<wbr />{segment}{/each}
            <span>{example.fn}()</span>
          </div>
          <div class="lines">
            <div class={{ lit: !returned }}>
              <span>{example.line}</span>
              <CostExpression
                expression={example.expression}
                operator={example.operator}
              />
            </div>
            {#if example.exit}
              <div class={{ lit: returned }}>
                <span>{example.exit.line}</span>
                <code>{example.exit.code}</code>
              </div>
            {/if}
          </div>
          <div class="pair">
            <div class="second"><span>Date + sort</span><strong>{example.left}</strong></div>
            <code>{example.operator}</code>
            <div class="first"><span>ID index</span><strong>{example.right}</strong></div>
          </div>
          <figcaption>
            <div class="step">
              <span aria-live="polite">Saved event {count(step.event + 1)}</span>
              {#if example.exit}
                <button onclick={() => (returned = !returned)}>
                  {#if returned}
                    <Icon
                      name="left"
                      size={16}
                    />Back to line {example.line}
                  {:else}
                    Go to line {example.exit.line}<Icon
                      name="right"
                      size={16}
                    />
                  {/if}
                </button>
              {/if}
            </div>
            <div
              class="answer"
              aria-live="polite"
            >
              {#if returned}
                The function returned <code>−1</code>. Here that means the first plan, the date
                search, costs less.
              {:else}
                Is the date plan cheaper? Yes. The comparison is <code>true</code>.
              {/if}
            </div>
          </figcaption>
        </figure>
        {#if example.exit}
          <p>
            We recorded the two numbers at line {example.line} and the value the function returned.
            The replay works out which <code>return</code> line to highlight from the blocks of code
            that ran.
          </p>
        {/if}
        <p>
          We match the recorded numbers to the alternatives Postgres considered. If the evidence is
          missing, the page won’t claim that this comparison made the choice.
        </p>
      </section>

      <section id="recording">
        <h2>How do I read the graph?</h2>
        <p>
          Read from left to right. Each strip represents a function call. The strips above it show
          calls it made. Small calls can merge at this scale.
        </p>
        <figure class="recording">
          <div class="legend">
            Saved run · LIMIT 34 <strong>{count(example.chart.events)} events</strong>
          </div>
          <RecordedCalls
            chart={example.chart}
            interactive
            decision={example.event}
          />
        </figure>
        <p>
          <strong>Width counts recorded events.</strong> It tells you where many steps happened. A
          wide section might have taken very little time.
        </p>
        <p>
          The colors start at the first calls we recognize for each stage. The boundaries are
          approximate. Some queries still do planning work after execution starts.
        </p>
        <h3>What’s missing?</h3>
        <p>
          The compiler can group several lines into one block. The highlighted line can mark the
          start of that block. A <code>~</code> before a line number means the replay is using the
          last known location.
        </p>
        <p>
          Repeated work gets shortened. Postgres might compare thousands of orders in a loop. The
          counters can keep rising after we stop saving each trip through that loop.
        </p>
        <details>
          <summary>What are the recording limits? <Icon name="down" /></summary>
          <p>
            Within one call, the recorder starts condensing repeats after 24 visits. It also limits
            the detailed log to about 2,000 calls per function.
          </p>
          <p>
            As its 16 MiB buffer fills, the recorder favors code it hasn’t seen yet. It marks gaps
            and cuts. Some helper functions have no recording calls. Errors can skip normal returns.
          </p>
          <p>
            <strong>Play</strong> follows the highlights. <strong>Next line</strong> steps through
            the current function. Drag across the graph to choose a different moment. Replay reads
            the events in memory, so it won’t run your SQL again.
          </p>
        </details>
      </section>

      <section id="timing">
        <h2>What do the times measure?</h2>
        <p>
          Recording every step takes work. For a guided comparison we time the query first and
          record its steps in a separate run.
        </p>
        <figure class="timing">
          <ol>
            <li><span>Warm up</span><strong>2 runs</strong></li>
            <li><span>Time the query</span><strong>3 runs</strong></li>
            <li><span>Save steps</span><strong>1 run</strong></li>
          </ol>
          <figcaption>
            For each query in a live pair, we show the middle of the three timed runs. The separate
            recording supplies the plan and the row counts.
          </figcaption>
        </figure>
        <p>
          The clock covers the query inside the browser’s copy of Postgres. Downloads, drawing the
          result and replaying it happen outside that time.
        </p>
        <p>
          For saved examples, we used the middle of nine timings on the computer that built the
          site. Run a query live for your own times.
        </p>
        <p>
          <strong>Single query</strong> mode works differently. We run your script once because it
          may change data. The time shown includes recording the last statement.
        </p>
        <p>
          Browser clocks can round short times to zero. A single connection, a local copy of the
          data and no trip to a remote server make this a poor predictor of production latency.
        </p>
      </section>

      <section id="verification">
        <h2>How do we know it’s right?</h2>
        <p>
          We built the same PostgreSQL release for a regular computer using a different compiler,
          GCC. Then we compared the results of running the example statements on both builds.
        </p>
        <div class="checks">
          <table>
            <thead>
              <tr>
                <th>What we compared</th>
                <th>Matches</th>
                <th>Checked</th>
              </tr>
            </thead>
            <tbody>
              {#each stats as [label, same, total], i (label)}
                <tr class={i === 2 ? 'group' : ''}>
                  <th scope="row">{label}</th>
                  <td>{count(same)}</td>
                  <td>{count(total)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <p>
          For replies we ignored reported planning time. For query plans we ignored peak memory
          figures. You can <a href="engine/replay.json">read the replay results</a>.
        </p>
        <p>
          The last two rows are a separate test. We used GCC’s line counter, <code>gcov</code>, on
          {check.queries} queries. We counted each comparable C line once per query where either
          build saw it run.
        </p>
        <p>
          The builds disagreed about whether a line ran in
          <strong>{count(check.seen - check.agreed)} cases</strong>. They differed more often on the
          number of visits. <a href="engine/check.json">See each test query and its counts</a>.
        </p>
        <p>
          These checks give us confidence in the examples. They can’t verify every step, its exact
          order, or an arbitrary query you write.
        </p>
      </section>

      <section id="shop">
        <h2>Where did the orders come from?</h2>
        <p>
          SQL generated 10,000 fictional customers and {count(data.shop.orders)} orders. One new
          order arrives every nine minutes. A fixed random seed makes the dataset repeatable.
        </p>
        <p>
          We also fix the sampling seed Postgres uses to collect statistics. You can rebuild the
          rows elsewhere and still get different estimates.
        </p>
        <details>
          <summary>Read the SQL that creates the sample tables <Icon name="down" /></summary>
          <p>
            This is the build script. It runs on an empty installation with the
            <code>pageinspect</code> extension available.
          </p>
          <pre><code>{data.recipe}</code></pre>
        </details>
        <p>
          For other data to practice on, see the
          <a href="https://github.com/dimitri/TheArtOfPostgreSQL">
            datasets from The Art of PostgreSQL
          </a>
          or the
          <a href="https://pgexercises.com/gettingstarted.html">
            club database from PostgreSQL Exercises
          </a>.
        </p>
        <div class="links">
          <a
            class="big-action"
            href="sixth"
          >
            Start with The 6th run <Icon name="arrow" />
          </a><a href="trace">Open SQL Tracer</a>
        </div>
      </section>

      <footer id="licenses">
        <a href="./">All stories</a><a href="license.txt">MIT license</a><a
          href="postgresql-license.txt"
        >
          PostgreSQL license
        </a><a href="third-party-licenses.txt">Other licenses</a>
      </footer>
    </article>
  </main>
</div>

<style>
  main {
    display: grid;
    grid-template-columns: minmax(178px, 220px) minmax(0, 735px);
    justify-content: center;
    align-items: start;
    gap: clamp(54px, 7vw, 125px);
    padding: clamp(58px, 8.5vh, 110px) var(--outer) 55px;
  }
  aside {
    position: sticky;
    top: 44px;
  }
  aside h2 {
    color: var(--ink);
    font-weight: 620;
    font-size: 18px;
    letter-spacing: -0.4px;
    margin-bottom: 12px;
  }
  nav a {
    display: flex;
    align-items: center;
    min-height: 42px;
    font-size: 16px;
    letter-spacing: -0.2px;
    color: var(--muted);
    text-decoration: none;
  }
  nav a:hover,
  nav a.try {
    color: var(--accent);
  }
  nav a[aria-current] {
    color: var(--ink);
    position: relative;
  }
  nav a[aria-current]::before {
    content: '';
    position: absolute;
    left: -14px;
    width: 3px;
    height: 18px;
    border-radius: 2px;
    background: var(--accent);
  }
  nav a.try {
    gap: 8px;
    margin-top: 13px;
    font-weight: 570;
  }
  .contents {
    display: none;
  }
  article {
    font-size: clamp(17px, 1.37vw, 20px);
    line-height: 1.62;
    letter-spacing: -0.15px;
    color: var(--body-text);
    min-width: 0;
  }
  h1,
  section h2,
  section h3 {
    color: var(--ink);
    line-height: 1.1;
    letter-spacing: -0.045em;
    font-weight: 650;
  }
  h1 {
    font-size: clamp(50px, 5.25vw, 75px);
    line-height: 1.02;
    letter-spacing: -0.055em;
    max-width: 18ch;
  }
  h1 span {
    color: var(--accent);
  }
  .lead {
    font-size: clamp(20px, 1.7vw, 25px);
    line-height: 1.48;
    margin-top: 22px;
  }
  article strong {
    font-weight: 620;
    color: var(--ink);
  }
  article a {
    color: var(--accent);
    text-decoration: underline;
    text-decoration-color: #7ae4be55;
    text-decoration-thickness: 1px;
    text-underline-offset: 4px;
  }
  article a:hover {
    text-decoration-color: var(--accent);
  }
  section {
    margin-top: clamp(47px, 6.4vw, 82px);
    scroll-margin-top: 36px;
  }
  section h2 {
    font-size: clamp(32px, 3.15vw, 45px);
    margin-bottom: 20px;
    text-wrap: pretty;
  }
  section h3 {
    margin: 31px 0 12px;
    font-size: 26px;
  }
  section p {
    margin-top: 18px;
  }
  article p code,
  article figcaption code {
    font-size: 0.88em;
    color: var(--ink);
    overflow-wrap: anywhere;
  }
  article figure,
  .checks {
    border: 1px solid var(--stroke);
    border-radius: 12px;
    overflow: clip;
    margin: 25px 0;
    background: var(--shade);
  }
  .intro {
    margin-top: 32px;
  }
  pre,
  .query {
    margin: 0;
    padding: 24px 28px;
    background: var(--base);
    font: 500 17px/1.82 var(--mono);
    letter-spacing: -0.45px;
    color: var(--ink);
    overflow: auto;
  }
  .intro figcaption a {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  figcaption {
    padding: 15px 26px;
    color: var(--muted);
    font-size: 16px;
    line-height: 1.5;
    border-top: 1px solid var(--rule);
  }
  .routes {
    margin: 23px 0;
  }
  .routes div {
    display: grid;
    grid-template-columns: 95px minmax(0, 1fr);
    gap: 18px;
    padding: 13px 0;
    border-top: 1px solid var(--rule);
  }
  .routes div:last-child {
    border-bottom: 1px solid var(--rule);
  }
  dt {
    font-weight: 620;
    color: var(--ink);
  }
  .estimate {
    padding: 22px 26px 0;
  }
  .estimate h3 {
    font-size: 20px;
    letter-spacing: -0.45px;
    margin: 0 0 19px;
  }
  .legend {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 6px;
    font-size: 16px;
  }
  .legend strong {
    font: 600 16px var(--mono);
  }
  .track {
    height: 13px;
    background: var(--raised);
    border-radius: 3px;
    margin: 6px 0 15px;
    overflow: hidden;
  }
  .track div {
    height: 100%;
    background: var(--muted);
  }
  .track .actual {
    background: var(--first);
  }
  .estimate figcaption {
    margin: 24px -26px 0;
  }
  details {
    border-block: 1px solid var(--rule);
    margin-top: 25px;
    padding: 2px 0;
  }
  summary {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 16px 0;
    color: var(--ink);
    cursor: pointer;
    font-size: 17px;
    font-weight: 580;
    line-height: 1.35;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary :global(svg) {
    flex: none;
    color: var(--muted);
  }
  details[open] summary :global(svg) {
    transform: rotate(180deg);
  }
  details[open] {
    padding-bottom: 20px;
  }
  details p {
    font-size: 0.94em;
    margin: 2px 0 13px;
  }
  .explain {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--ink);
    border: 1px solid var(--stroke);
    border-radius: 7px;
    padding: 9px 14px;
    font-weight: 580;
    font-size: 16px;
    background: var(--shade);
    margin-bottom: 16px;
    min-height: 44px;
  }
  .explain:hover {
    color: var(--accent);
    border-color: currentColor;
  }
  details pre {
    max-height: 400px;
    font-size: 14px;
    padding: 18px;
    border-radius: 7px;
  }
  .source {
    scroll-margin-top: 40px;
  }
  .filename {
    font: 500 13px/1.55 var(--mono);
    padding: 16px 24px;
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .filename span {
    display: block;
    margin-top: 5px;
    font-size: 15px;
    color: var(--func);
  }
  .lines {
    background: var(--base);
    padding-block: 9px;
  }
  .lines > div {
    display: grid;
    grid-template-columns: 2ch minmax(0, 1fr);
    gap: 18px;
    padding: 9px 22px;
    border-left: 3px solid transparent;
    font: 500 17px/1.65 var(--mono);
    color: var(--muted);
    transition:
      background-color 0.25s,
      border-color 0.25s;
  }
  .lines .lit {
    border-color: var(--gold);
    background: var(--mark);
    color: var(--ink);
  }
  .lines .lit span {
    color: var(--gold);
  }
  .lines code {
    padding-left: 2ch;
  }
  .step {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    flex-wrap: wrap;
  }
  .step button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-height: 44px;
    font-weight: 600;
    color: var(--accent);
  }
  .step button:hover {
    color: var(--accent-hover);
  }
  .source figcaption {
    padding-top: 8px;
  }
  .answer {
    color: var(--body-text);
    min-height: 3em;
    margin-top: 4px;
    text-wrap: pretty;
  }
  .pair {
    display: flex;
    align-items: center;
    justify-content: space-around;
    gap: 12px;
    padding: 24px;
    text-align: center;
  }
  .pair span {
    display: block;
    font-size: 16px;
  }
  .pair strong {
    font: 600 27px/1.3 var(--mono);
    letter-spacing: -1px;
    color: inherit;
  }
  .recording {
    padding: 22px 24px 14px;
  }
  .recording .legend {
    margin-bottom: 18px;
  }
  .timing ol {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    padding-block: 27px;
  }
  .timing li {
    display: flex;
    flex-direction: column;
    text-align: center;
    font-size: 16px;
  }
  .timing li + li {
    border-left: 1px solid var(--rule);
  }
  .timing li:nth-child(2) strong {
    color: var(--accent);
  }
  .timing strong {
    font: 550 19px/1.5 var(--mono);
  }
  .checks {
    padding: 9px 24px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 16px;
    line-height: 1.35;
  }
  th,
  td {
    padding: 12px 0;
    text-align: right;
    font-weight: 500;
    vertical-align: middle;
  }
  th:first-child {
    text-align: left;
  }
  td {
    font-family: var(--mono);
    color: var(--ink);
  }
  thead th {
    color: var(--soft);
    font-size: 14px;
  }
  tr.group,
  thead tr {
    border-bottom: 1px solid var(--rule);
  }
  tr.group {
    border-top: 1px solid var(--rule);
    border-bottom: 0;
  }
  .links,
  footer {
    display: flex;
    align-items: center;
    gap: 18px 26px;
    flex-wrap: wrap;
    margin-top: 30px;
    font-size: 16px;
  }
  .links .big-action {
    text-decoration: none;
    color: #0a271e;
  }
  .links .big-action:hover {
    background: var(--accent-hover);
  }
  footer {
    margin-top: 68px;
    padding-top: 22px;
    border-top: 1px solid var(--rule);
    font-size: 14px;
  }
  footer a {
    color: var(--muted);
    text-decoration: none;
  }
  @media (max-width: 940px) {
    main {
      grid-template-columns: minmax(0, 700px);
      padding-top: 46px;
    }
    aside {
      display: none;
    }
    .contents {
      display: block;
    }
    .contents a {
      text-decoration: none;
    }
  }
  @media (max-width: 600px) {
    main {
      padding-top: 34px;
      padding-bottom: 31px;
    }
    h1 {
      font-size: clamp(38px, 10.6vw, 51px);
    }
    .lead {
      font-size: 19px;
      margin-top: 15px;
    }
    article {
      font-size: 17px;
      line-height: 1.55;
    }
    section h2 {
      font-size: 30px;
      margin-bottom: 16px;
    }
    section p {
      margin-top: 15px;
    }
    .routes div {
      grid-template-columns: 1fr;
      gap: 5px;
    }
    section h3 {
      font-size: 23px;
    }
    article figure,
    .checks {
      margin: 20px 0;
    }
    pre,
    .query {
      font-size: clamp(12.5px, 3.65vw, 16px);
      padding: 15px;
    }
    .lines > div {
      padding: 8px 11px;
      gap: 10px;
      font-size: clamp(13px, 3.7vw, 16px);
    }
    .answer {
      min-height: 4.5em;
    }
    .filename {
      padding: 12px 15px;
      font-size: 12px;
    }
    .filename span {
      font-size: 13px;
    }
    figcaption {
      padding: 13px 15px;
      font-size: 14px;
    }
    .pair {
      padding: 15px;
      gap: 6px;
    }
    .pair strong {
      font-size: 20px;
    }
    .pair span,
    .legend,
    .legend strong,
    .timing li {
      font-size: 14px;
    }
    .estimate {
      padding: 17px 15px 0;
    }
    .estimate figcaption {
      margin: 17px -15px 0;
    }
    .timing ol {
      padding-block: 15px;
    }
    .timing strong {
      font-size: 15px;
    }
    .recording {
      padding: 13px;
    }
    .recording .legend {
      margin-bottom: 14px;
    }
    .checks {
      padding: 6px 12px;
    }
    table {
      font-size: 14px;
    }
    thead th {
      font-size: 12px;
    }
    td {
      font-size: 13px;
      padding-left: 9px;
    }
    .links,
    footer {
      gap: 14px;
      font-size: 15px;
    }
  }
</style>
