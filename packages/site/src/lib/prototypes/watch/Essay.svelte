<script lang="ts">
  import { rowsRead } from '#lib/chapters/RowsRead.ts';
  import SourceDialog from '#lib/code/SourceDialog.svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import { highlightsOf } from '#lib/debugger/Highlights.ts';
  import { count, plural } from '#lib/figures/Format.ts';
  import { callsOf, scans } from '#lib/run/Look.ts';
  import About from './About.svelte';
  import { progress, type Example } from './Example.svelte.ts';
  import Experiment from './Experiment.svelte';
  import Receipt from './Receipt.svelte';

  const {
    example,
    inspect,
    stepThrough,
  }: {
    readonly example: Example;
    readonly inspect: () => void;
    readonly stepThrough: (at: number) => void;
  } = $props();

  const run = $derived(example.run);
  const decimal = $derived(example.side === 1);
  const wholeChecked = $derived(rowsRead(example.pair[0]));
  const decimalChecked = $derived(rowsRead(example.pair[1]));
  const comparisonCount = $derived(callsOf(example.atlas, example.pair[1].trace, 'numeric_eq'));
  const scan = $derived(scans(run)[0]);
  let about = $state(false);
  let open = $state<{ id: number; line: number }>();
  let touched = $state(false);

  function choose(side: 0 | 1) {
    example.side = side;
    touched = true;
  }
</script>

{#snippet choice()}
  <span
    class="choice"
    role="group"
    aria-label="Write the order number as"
  >
    <button
      aria-pressed={!decimal}
      onclick={() => choose(0)}
    >
      42
    </button>
    <button
      aria-pressed={decimal}
      onclick={() => choose(1)}
    >
      42.0
    </button>
  </span>
{/snippet}

<article class={['essay', decimal && 'decimal']}>
  <header class="masthead">
    <span>
      <svg
        width="35"
        height="31"
        viewBox="0 0 35 31"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M17 1 32 8 17 15 2 8Z M2 8v14l15 8 15-8V8M17 15v15M10 5l15 7v7l-4 2v-7L6 7" />
        <path d="m6 18 7 4m-7 0 7 4" />
      </svg>
      Watch your query
    </span>
    <button
      aria-label="How this works"
      onclick={() => (about = true)}
    >
      <em>How this works</em>
      <Icon
        name="info"
        size={16}
      />
    </button>
  </header>

  <div class="hero">
    <div class="intro">
      <h1>
        The price of a<br /><em>decimal point<span>.</span></em>
      </h1>
      <p>
        You’re building an order history page. Someone asks for order 42. Does it matter if your SQL
        says <code>42</code> or <code>42.0</code>?
      </p>
      <div class="sample">
        <div>SELECT * FROM orders</div>
        <div>WHERE id = {@render choice()}</div>
      </div>
      <div class="invitation">
        <span>
          {touched ? plural(rowsRead(run), 'row checked', 'rows checked') : 'Try both numbers.'}
        </span>
        <svg
          width="54"
          height="30"
          viewBox="0 0 54 30"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M2 23Q44 31 48 3m-9 5 9-6 4 10" />
        </svg>
      </div>
    </div>
    <div class="print">
      <Receipt {run} />
    </div>
    <div class="origin">
      <span>{run.isLive ? 'Measured in this tab' : 'Recorded on Postgres 19.0'}</span>
      <button
        onclick={example.rerun}
        disabled={example.task.isRunning}
      >
        <Icon
          name="run"
          size={15}
        />{example.task.isRunning
          ? progress(example.lab)
          : run.isLive
            ? 'Run again'
            : 'Run both here'}
      </button>
      {#if example.task.failure}<div role="alert">{example.task.failure}</div>{/if}
    </div>
  </div>

  <div class="body">
    <section>
      <h2>Why read the other 99,999?</h2>
      <p>
        We generated 100,000 orders for a fictional shop. Each has a unique ID, stored as a whole
        number. The shop also has an <em>index</em>, a sorted list of IDs with directions to each
        order.
      </p>
      <p>
        Ask for <code>42</code> and Postgres uses that list. It checks
        {wholeChecked === 1 ? 'one row' : plural(wholeChecked, 'row', 'rows')} in the table. Write
        <code>42.0</code> and it checks <strong>all {count(decimalChecked)} of them</strong>. You’d
        never know from the result.
      </p>
      <p>
        In JavaScript, <code>42 === 42.0</code> is true. Postgres agrees that the numbers are equal.
        The catch is <em>how</em> it compares them.
      </p>
    </section>

    <section>
      <h2>Which side changes?</h2>
      <p>
        Postgres reads <code>42</code> as an integer, just like the ID. It reads
        <code>42.0</code> as a decimal. To compare the two, it turns the
        <em>column’s value</em> into a decimal. Watch the left side as you change the right.
      </p>
      <figure class="conversion">
        <div class="equation">
          <div class="column-side">
            <code>
              id{#if decimal}<b>::numeric</b>{/if}
            </code>
          </div>
          <span>=</span>{@render choice()}
        </div>
        <div class="paths">
          <svg
            viewBox="0 0 600 90"
            preserveAspectRatio="none"
            aria-hidden="true"
            fill="none"
            stroke-width="2"
          >
            <path
              pathLength="1"
              class="a"
              d="M300 0v16c0 42-153 14-153 59v10m-7-8 7 8 7-8"
            />
            <path
              pathLength="1"
              class="b"
              d="M300 0v16c0 42 153 14 153 59v10m-7-8 7 8-7-8"
            />
          </svg>
          <div class="a">
            <strong>Use the index</strong>
            <span>{plural(wholeChecked, 'row', 'rows')} checked</span>
          </div>
          <div class="b">
            <strong>Read the table</strong>
            <span>{plural(decimalChecked, 'row', 'rows')} checked</span>
          </div>
        </div>
        <figcaption>
          <span>From the {run.isLive ? 'live' : 'saved'} plan</span>
          <code>{scan?.['Index Cond'] ?? scan?.Filter}</code>
        </figcaption>
      </figure>
      <p>
        That extra <code>::numeric</code> means “turn this into a decimal.” The index lists plain
        IDs. It can’t look up that new expression directly. So Postgres goes through the orders,
        converting each ID as it goes.
      </p>
      <p>
        The recording shows Postgres calling <code>numeric_eq</code>, the function that compares two
        decimals, <strong>{count(comparisonCount)} times</strong>.
      </p>
    </section>
    <section>
      <h2>Where does Postgres decide?</h2>
      <p>
        Before it reads an order, Postgres asks a question about the ID. Does the type I have differ
        from the type I need? Here’s the actual check in the code that ran.
      </p>

      <svelte:boundary>
        {const step = $derived((await highlightsOf(example.lab, example.atlas, run))[2])}
        {#if step}
          <figure class="code-check">
            <div class="code-top">
              <button
                onclick={() => (open = { id: step.call.source.functionIndex, line: step.line })}
              >
                {step.call.source.path.split('/').at(-1)} · line {step.line}
                <Icon
                  name="expand"
                  size={14}
                />
              </button>
              {@render choice()}
            </div>
            <code class="condition">{step.call.source.lines[step.line - 1]?.trim()}</code>
            <div class="reading">
              <strong>{step.value}</strong>
              <p>
                {decimal
                  ? 'Yes. The ID is an integer (23), but this comparison needs a decimal (1700).'
                  : 'No. The ID is an integer (23) and this comparison needs an integer (23). Postgres can leave it alone.'}
              </p>
              <button
                class="step-into"
                disabled={example.editorRunning}
                onclick={() => stepThrough(step.event)}
              >
                Step through this check
                <Icon
                  name="arrow"
                  size={17}
                />
              </button>
            </div>
          </figure>
        {/if}
        {#snippet pending()}<p>Finding the comparison in the recording…</p>{/snippet}
        {#snippet failed(_, reset)}
          <p>The code didn’t load. <button onclick={reset}>Try again</button></p>
        {/snippet}
      </svelte:boundary>
      <p>
        Read <code>!=</code> as “is different from.” Those numbers are the labels Postgres gives its
        types. It’s only after this check that it decides how to find the row.
      </p>
    </section>
    <section>
      <h2>Try another order.</h2>
      <p>
        Pick any order from 1 to 100,000. We’ll ask for it three ways. In the third query, we’ll
        turn the number you typed into an integer instead. Can Postgres use the index again?
      </p>
      <div class="test"><Experiment {example} /></div>
      <p class="endnote">
        One detail for JavaScript developers. If you type <code>42.0</code> in your app, your
        database library might send <code>42</code>. What matters here is the SQL and the types that
        reach Postgres. Other tables and indexes can give different results.
      </p>
      <button
        class="more"
        onclick={inspect}
      >
        Try your own SQL
        <Icon
          name="arrow"
          size={21}
        />
      </button>
    </section>
  </div>
</article>

{#if about}<About close={() => (about = false)} />{/if}
{#if open}
  <SourceDialog
    atlas={example.atlas}
    runs={[run]}
    functionIndex={open.id}
    line={open.line}
    onClose={() => (open = undefined)}
  />
{/if}

<style>
  .essay {
    --paper: #f8f5eb;
    --ink: #221f1c;
    --blue: #234bbd;
    --red: #c1391f;
    --tone: var(--blue);
    --faint: #d6d1c5;
    --grey: #635f55;
    background: var(--paper);
    color: var(--ink);
    font:
      400 21px/1.53 Georgia,
      'Times New Roman',
      serif;
    min-height: 100%;
    padding: 0 clamp(20px, 7vw, 100px) 76px;
    overflow: hidden;
  }
  .essay.decimal {
    --tone: var(--red);
  }
  .masthead,
  .hero {
    max-width: 1180px;
    margin: 0 auto;
  }
  .masthead,
  .masthead span,
  .masthead button,
  .origin,
  .origin button,
  .invitation,
  .more,
  .code-top,
  .code-top button,
  figcaption,
  .equation {
    display: flex;
    align-items: center;
  }
  .masthead {
    height: 80px;
    justify-content: space-between;
    border-bottom: 1px solid #3c382e;
  }
  .masthead span {
    font-size: 23px;
    letter-spacing: -0.05em;
    font-weight: 600;
    gap: 12px;
  }
  .masthead svg {
    color: var(--blue);
  }
  .masthead button em {
    font-style: normal;
  }
  .masthead button {
    font: 500 15px var(--font-sans);
    gap: 8px;
    min-height: 44px;
  }
  .hero {
    display: grid;
    grid-template-columns: 56fr 44fr;
    grid-template-rows: auto auto;
    align-items: center;
    gap: 16px 3%;
    padding: clamp(54px, 8vh, 105px) 2% clamp(40px, 7vh, 105px);
    border-bottom: 1px solid var(--faint);
  }
  .intro {
    grid-area: 1/1;
  }
  h1 {
    font-size: clamp(64px, 6.8vw, 108px);
    letter-spacing: -0.05em;
    font-weight: 400;
    line-height: 0.96;
    white-space: nowrap;
  }
  h1 em {
    letter-spacing: -0.054em;
  }
  h1 em span {
    color: var(--red);
  }
  .intro p {
    font-size: clamp(20px, 1.8vw, 27px);
    line-height: 1.43;
    letter-spacing: -0.02em;
    max-width: 22em;
    margin-top: 30px;
  }
  .intro p code,
  .body p code {
    font: 500 0.84em var(--font-mono);
    background: #4538140c;
    padding: 0 0.15em;
    white-space: nowrap;
  }
  .sample {
    display: inline-block;
    margin-top: 30px;
    font: 550 clamp(19px, 1.75vw, 26px)/1.78 var(--font-mono);
    letter-spacing: -0.045em;
  }
  .choice {
    display: inline-flex;
    vertical-align: middle;
    border: 1px solid var(--tone);
    border-radius: 7px;
    overflow: hidden;
    font: 600 0.94em var(--font-mono);
    letter-spacing: -0.035em;
    color: var(--tone);
  }
  .choice button {
    padding: 7px 13px;
    min-width: 3.3em;
    min-height: 42px;
  }
  .choice button[aria-pressed='true'] {
    color: white;
    background: var(--tone);
  }
  .choice button[aria-pressed='false']:hover {
    background: #2828280c;
  }
  .choice button:focus-visible {
    outline-offset: -3px;
    outline-color: currentColor;
  }
  .invitation {
    gap: 4px;
    margin: 2px 0 0 13px;
    color: var(--tone);
    font-size: 19px;
    font-style: italic;
    letter-spacing: -0.025em;
    min-height: 35px;
  }
  .invitation svg {
    margin-top: -6px;
  }
  .print {
    grid-area: 1/2/3/3;
    min-width: 0;
    display: grid;
    place-items: center;
    grid-template-columns: 1fr;
  }
  .origin {
    grid-area: 2/1;
    column-gap: 13px;
    font: 400 14px/1.5 var(--font-sans);
    color: var(--grey);
    flex-wrap: wrap;
  }
  .origin button,
  .code-top > button {
    text-decoration: underline;
    text-underline-offset: 4px;
    color: var(--blue);
    gap: 6px;
    min-height: 40px;
  }
  .origin button:hover,
  .code-top > button:hover,
  .masthead button:hover {
    color: var(--red);
  }
  .origin button:disabled {
    opacity: 0.7;
  }
  .body {
    max-width: 650px;
    margin: 0 auto;
    padding-top: clamp(50px, 7.5vw, 110px);
  }
  .body section + section {
    margin-top: 76px;
  }
  h2 {
    font-size: clamp(38px, 3.8vw, 58px);
    letter-spacing: -0.045em;
    line-height: 1.11;
    font-weight: 400;
    margin-bottom: 25px;
  }
  .body p {
    margin: 0 0 1.18em;
    letter-spacing: -0.009em;
    text-wrap: pretty;
  }
  .body strong {
    font-weight: bold;
  }
  .conversion,
  .code-check,
  .test {
    margin: 38px -28px;
    background: #fffdf6;
    border: 1px solid var(--faint);
    box-shadow: 0 3px 0 #453b2009;
  }
  .equation {
    justify-content: center;
    gap: 16px;
    padding: 32px 16px 0;
    font: 550 22px var(--font-mono);
  }
  .equation b {
    color: var(--red);
    font-weight: 550;
  }
  .paths {
    display: grid;
    grid-template-columns: 1fr 1fr;
    padding: 12px 4% 32px;
  }
  .paths svg {
    width: 100%;
    height: 78px;
    grid-column: 1/-1;
  }
  .paths .a,
  .decimal .paths .b {
    color: var(--tone);
    stroke: var(--tone);
  }
  .paths .b,
  .decimal .paths .a {
    color: #827d71;
    stroke: #c8c3b6;
  }
  .paths div {
    display: flex;
    align-items: center;
    flex-direction: column;
    gap: 6px;
  }
  .paths strong {
    margin-top: 8px;
    font-size: 26px;
    letter-spacing: -0.04em;
    font-weight: 500;
    line-height: 1.15;
  }
  .paths span {
    font: 500 15px var(--font-mono);
    letter-spacing: -0.025em;
  }
  figcaption,
  .code-top {
    justify-content: space-between;
    gap: 6px;
    padding: 14px 26px;
    color: var(--grey);
    font: 400 15px var(--font-sans);
    flex-wrap: wrap;
  }
  figcaption {
    border-top: 1px solid var(--faint);
  }
  figcaption code {
    color: var(--tone);
    font-size: 15px;
  }
  .code-top {
    border-bottom: 1px solid var(--faint);
  }
  .code-top > .choice {
    font-size: 16px;
  }
  .condition {
    display: block;
    font: 550 clamp(15px, 1.38vw, 19px)/1.6 var(--font-mono);
    padding: 26px 26px 12px;
    letter-spacing: -0.03em;
  }
  .reading,
  .test {
    padding: 0 26px 26px;
  }
  .reading strong {
    color: var(--tone);
    font: 600 19px var(--font-mono);
  }
  .reading p {
    font: 400 18px/1.45 var(--font-sans);
    margin: 10px 0 0;
  }
  .test {
    padding-top: 26px;
  }
  .endnote {
    font: 400 18px/1.5 var(--font-sans);
    color: var(--grey);
  }
  .step-into {
    display: flex;
    align-items: center;
    gap: 8px;
    font: 550 16px var(--font-sans);
    color: var(--blue);
    min-height: 40px;
    margin-top: 8px;
  }
  .step-into:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .more {
    gap: 10px;
    font-size: 26px;
    letter-spacing: -0.04em;
    font-style: italic;
    color: var(--blue);
    border-bottom: 1px solid currentColor;
  }
  .more:hover {
    color: var(--red);
  }
  @media (prefers-reduced-motion: no-preference) {
    .paths :is(div, path) {
      transition:
        color 0.4s,
        stroke 0.4s;
    }
    .equation b {
      animation: convert 0.4s both;
    }
    .paths path.a,
    .decimal .paths path.b {
      stroke-dasharray: 1;
      animation: draw 0.62s cubic-bezier(0.15, 0.55, 0.42, 1) both;
    }
    .decimal .paths path.a,
    .paths path.b {
      animation: none;
    }
  }
  @keyframes convert {
    from {
      opacity: 0;
      filter: blur(3px);
    }
  }
  @keyframes draw {
    from {
      stroke-dashoffset: 1;
    }
    to {
      stroke-dashoffset: 0;
    }
  }
  @media (width < 1040px) {
    .essay {
      padding-inline: 5vw;
    }
    .hero {
      padding-inline: 0;
    }
  }
  @media (width < 820px) {
    .essay {
      padding-inline: clamp(21px, 6vw, 50px);
      font-size: 19px;
    }
    .masthead {
      height: 60px;
    }
    .masthead span {
      font-size: 19px;
      gap: 6px;
    }
    .masthead svg {
      width: 26px;
    }
    .masthead button {
      font-size: 14px;
    }
    .hero {
      display: flex;
      flex-direction: column;
      gap: 18px;
      padding: 38px 0 25px;
      align-items: center;
    }
    .intro {
      max-width: 28rem;
    }
    h1 {
      font-size: clamp(48px, 12.8vw, 75px);
      letter-spacing: -0.045em;
    }
    .intro p {
      font-size: 20px;
      line-height: 1.38;
      margin-top: 21px;
    }
    .sample {
      font-size: 18px;
      margin-top: 19px;
    }
    .invitation {
      font-size: 16px;
      justify-content: flex-start;
      min-height: 28px;
    }
    .print {
      width: 100%;
      transform: none;
      padding: 6px 0 0;
    }
    .origin {
      margin-top: 7px;
      justify-content: center;
      font-size: 13px;
      gap: 8px;
    }
    .body section + section {
      margin-top: 55px;
    }
    h2 {
      font-size: 36px;
      margin-bottom: 20px;
    }
    .conversion,
    .code-check,
    .test {
      margin: 30px -8px;
    }
    .equation {
      gap: 9px;
      font-size: clamp(15px, 4.5vw, 20px);
      padding: 21px 5px 0;
    }
    .choice button {
      padding: 6px 10px;
      min-width: 3em;
    }
    .paths {
      padding-inline: 3%;
      padding-bottom: 20px;
    }
    .paths svg {
      height: 55px;
    }
    .paths strong {
      font-size: clamp(17px, 5vw, 22px);
    }
    .paths span {
      font-size: clamp(10px, 3vw, 13px);
    }
    figcaption,
    .code-top {
      padding: 12px 15px;
      font-size: 13px;
    }
    .condition {
      padding: 20px 15px 10px;
      overflow-wrap: anywhere;
    }
    .reading {
      padding: 0 15px 20px;
    }
    .reading p {
      font-size: 16px;
    }
    .test {
      padding: 17px;
    }
  }
  @media (width < 370px) {
    .masthead button em {
      display: none;
    }
    .masthead button {
      width: 44px;
      justify-content: center;
    }
    .intro p {
      font-size: 18px;
    }
    .hero {
      padding-top: 27px;
    }
    h1 {
      font-size: 44px;
    }
    .sample {
      font-size: 16px;
    }
    .code-top {
      padding-inline: 10px;
      font-size: 12px;
    }
    .code-top .choice {
      font-size: 14px;
    }
    .equation {
      gap: 6px;
    }
  }
</style>
