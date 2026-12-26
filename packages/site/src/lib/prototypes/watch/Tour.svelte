<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import { rowsRead } from '#lib/chapters/RowsRead.ts';
  import SourceDialog from '#lib/code/SourceDialog.svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import { chapters, highlightsOf, type Highlight } from '#lib/debugger/Highlights.ts';
  import { count, plural } from '#lib/figures/Format.ts';
  import About from './About.svelte';
  import Dial from './Dial.svelte';
  import { progress, type Example } from './Example.svelte.ts';
  import Lines from './Lines.svelte';
  import SearchPage from './SearchPage.svelte';

  const {
    example,
    inspect,
    stepThrough,
  }: {
    readonly example: Example;
    readonly inspect: () => void;
    readonly stepThrough: (at: number) => void;
  } = $props();

  const mobile = new MediaQuery('width < 800px');
  const run = $derived(example.run);
  const decimal = $derived(example.side === 1);
  let page = $state(0);
  let searchEvent = $state<number>();
  let playing = $state(false);
  let about = $state(false);
  let source = $state<{ id: number; line?: number }>();
  let failed = $state(false);
  let attempt = $state(0);
  let highlights = $state.raw<readonly (readonly Highlight[])[]>();
  const current = $derived(highlights?.[example.side]?.[page - 1]);

  const position = $derived(
    page === 5 && !decimal && searchEvent !== undefined ? searchEvent : (current?.event ?? 0)
  );

  const final = $derived(page === chapters.length - 1);
  const row = $derived(run.reply.results[0]?.rows[0]);
  const colors = ['#bdfccc', '#f2cd72', '#ff926e', '#ff926e', '#b097ff', '#71e6c6', '#71e6c6'];

  $effect(() => {
    const next = example.pair;
    void attempt;
    let active = true;
    highlights = undefined;
    failed = false;
    void Promise.all(next.map((item) => highlightsOf(example.lab, example.atlas, item))).then(
      (value) => {
        if (active) highlights = value;
      },
      () => {
        if (active) {
          failed = true;
          playing = false;
        }
      }
    );

    return () => {
      active = false;
    };
  });

  function show(next: number, play = false) {
    searchEvent = undefined;
    page = next;
    playing = play && !final;
  }

  const toggle = () => {
    if (playing) playing = false;
    else if (page === 0 || final) show(1, true);
    else playing = true;
  };

  function flip() {
    playing = false;
    searchEvent = undefined;
    example.side = decimal ? 0 : 1;
  }

  const duration = $derived(page === 3 || page === 4 || page === 5 ? 15000 : 12000);

  $effect(() => {
    if (!playing || !current) return;
    const next = page + 1;
    const timer = setTimeout(() => show(next, true), duration);

    return () => clearTimeout(timer);
  });

  const open = (id: number, line?: number) => {
    playing = false;
    source = line === undefined ? { id } : { id, line };
  };

  function keys(event: KeyboardEvent) {
    if (event.defaultPrevented || about || source || event.metaKey || event.altKey || event.ctrlKey)
      return;

    if (
      event.target instanceof HTMLElement &&
      event.target.closest('button,input,textarea,select,a')
    )
      return;

    if (event.key === ' ') toggle();
    else if (event.key === 'ArrowDown' && !final) show(page + 1);
    else if (event.key === 'ArrowUp' && page > 0) show(page - 1);
    else return;
    event.preventDefault();
  }
</script>

<svelte:window onkeydown={keys} />
<section
  class="tour"
  style:--accent={colors[page]}
>
  <header>
    <button
      class="brand"
      onclick={() => show(0)}
    >
      <svg
        viewBox="0 0 32 32"
        width="31"
        height="31"
        fill="none"
        stroke="currentColor"
        stroke-width="2.4"
        aria-hidden="true"
      >
        <circle
          cx="16"
          cy="16"
          r="13.8"
          stroke-dasharray="53 3 19 12"
          transform="rotate(-90 16 16)"
        />
        <circle
          cx="16"
          cy="16"
          r="9"
          stroke-dasharray="34 4 14 5"
          transform="rotate(58 16 16)"
        />
        <path
          d="M14 12 20 16 14 20Z"
          fill="currentColor"
          stroke-width="1"
        />
      </svg>
      Watch your query
    </button>
    <div class="toplinks">
      <span class="pg">PostgreSQL 19.0</span>
      <button
        onclick={() => {
          about = true;
          playing = false;
        }}
      >
        <Icon
          name="info"
          size={16}
        />How it works
      </button>
    </div>
  </header>

  <div class={['stage', page > 0 && 'detail']}>
    <div class="story">
      <div class="chapter">
        <span class="dash"></span>
        {page === 0 ? 'Inside Postgres' : '0' + page + ' / 06 ' + chapters[page]}
      </div>
      <div
        class="words"
        aria-live="polite"
      >
        {#if page === 0}
          <h1>How does Postgres find <em>one row?</em></h1>
          <p>
            We made a shop with 100,000 orders. Follow one query from the SQL you type to the row
            you get back.
          </p>
        {:else if current}
          <h1>{current.title}</h1>
          <p>{current.text}</p>
        {:else if failed}
          <h1>The code didn’t load.</h1>
          <button
            class="retry"
            onclick={() => (attempt += 1)}
          >
            Try again
          </button>
        {:else}
          <h1>Opening the code…</h1>
        {/if}
      </div>
      <div class="sql">
        <code>
          <span>SELECT</span> * <span>FROM</span> orders<br /><span>WHERE</span> id =
          <b>{example.literal}</b>
        </code>
        <button
          class="swap"
          onclick={flip}
        >
          <Icon
            name="run"
            size={14}
          />{decimal ? 'Try 42' : 'Try 42.0'}
        </button>
      </div>
      <div class="origin">
        <i class={{ live: run.isLive }}></i>
        <span>
          {run.isLive ? 'Ran here' : 'Saved run'} · {plural(rowsRead(run), 'row', 'rows')} checked
        </span>
        <button
          onclick={() => {
            playing = false;
            example.rerun();
          }}
          disabled={example.task.isRunning}
        >
          {example.task.isRunning
            ? progress(example.lab)
            : run.isLive
              ? 'Rerun'
              : 'Run in this tab'}
        </button>
      </div>
      {#if example.task.failure}
        <div
          class="failure"
          role="alert"
        >
          {example.task.failure}
        </div>
      {/if}
    </div>

    <div class="view">
      <div class="disc">
        <Dial
          atlas={example.atlas}
          {run}
          {playing}
          focus={current?.event}
          {open}
        />
      </div>
      {#if page === 0}
        <p class="legend">
          Read clockwise. Each arc is a function call.<br />Longer arcs contain more recorded steps.
        </p>
      {:else if current}
        {#key page}
          <div
            class="window"
            style:--arrival={playing ? '1.5s' : '.62s'}
          >
            <div class="filename">
              <button
                class="file"
                aria-label="Open full function"
                onclick={() => open(current.call.source.functionIndex, current.line)}
              >
                <Icon
                  name="expand"
                  size={15}
                />{current.call.source.path.split('/').at(-1)}
              </button>
              <button
                class="step-into"
                disabled={example.editorRunning}
                onclick={() => stepThrough(position)}
              >
                Step through
                <Icon
                  name="arrow"
                  size={16}
                />
              </button>
            </div>
            <div class="source">
              <Lines
                source={current.call.source}
                line={current.line}
                before={mobile.current ? 1 : 2}
                after={mobile.current ? 1 : 2}
              />
            </div>
            <div class="value">
              {#if current.call.source.detail.name === '_bt_binsrch'}
                <SearchPage
                  onMove={(at) => (searchEvent = at)}
                  atlas={example.atlas}
                  {run}
                  step={current}
                  {playing}
                  pause={() => (playing = false)}
                />
              {:else}
                {#key current}<strong>{current.value}</strong>{/key}
                {#if final}
                  <p>
                    Both queries returned these five values. With <b>42</b>, Postgres checked
                    {plural(rowsRead(example.pair[0]), 'row', 'rows')}. With <b>42.0</b>, it checked
                    {count(rowsRead(example.pair[1]))}.
                  </p>
                {:else}
                  <p>{current.detail}</p>
                {/if}
              {/if}
            </div>
            {#if final && row}
              <div class="result">
                <div><small>ORDER</small>#{row[0]}</div>
                <div><small>CUSTOMER</small>#{row[1]}</div>
                <div><small>STATUS</small>{row[2]}</div>
                <div><small>TOTAL</small>{row[3]}</div>
                <div><small>PLACED</small>{row[4]?.slice(0, 16)}</div>
              </div>
            {/if}
          </div>
        {/key}
      {/if}
    </div>

    <div class="controls">
      {#if page > 0}
        <button
          class="round"
          aria-label="Previous stop"
          onclick={() => show(page - 1)}
        >
          <Icon name="back" />
        </button>
      {/if}
      <button
        class="primary"
        onclick={toggle}
      >
        <Icon name={playing ? 'pause' : final ? 'run' : 'play'} />
        {playing ? 'Pause' : final ? 'Replay' : page === 0 ? 'Play the tour' : 'Continue'}
      </button>
      {#if page === 0}
        <button
          class="text-btn"
          onclick={() => show(1)}
        >
          Step by step
          <Icon
            name="arrow"
            size={17}
          />
        </button>
      {:else if !final}
        <button
          class="round"
          aria-label="Next stop"
          onclick={() => show(page + 1)}
        >
          <Icon name="next" />
        </button>
      {:else}
        <button
          class="text-btn"
          onclick={() => {
            flip();
            show(3);
          }}
        >
          See why
          <Icon
            name="arrow"
            size={17}
          />
        </button>
      {/if}
    </div>
  </div>

  <footer>
    <div
      class="stops"
      style:--duration={duration + 'ms'}
    >
      {#each chapters as label, i (label)}
        <button
          aria-label={label}
          aria-current={page === i ? 'step' : undefined}
          onclick={() => show(i)}
          style:--swatch={colors[i]}
        >
          <span class={['rule', i === page && playing && !!current && 'advancing']}></span>
          <span class="index">{'0' + i}</span>
          <span class="step-title">{label}</span>
        </button>
      {/each}
    </div>
    <div class="footnote">
      {#if current}
        <span>
          Step {count(position + 1)} of {count(run.trace.eventCount)} ·
          {plural(run.totals.files, 'file', 'files')} in this run
        </span>
      {:else}
        <span>Tap an arc to see its code. The replay skips repeated calls.</span>
      {/if}
      <button onclick={inspect}>
        Write your own SQL
        <Icon
          name="arrow"
          size={15}
        />
      </button>
    </div>
  </footer>
</section>
{#if about}<About close={() => (about = false)} />{/if}
{#if source}
  <SourceDialog
    atlas={example.atlas}
    runs={[run]}
    functionIndex={source.id}
    line={source.line}
    onClose={() => (source = undefined)}
  />
{/if}

<style>
  .tour {
    --ground: #0e1114;
    --fg: #f4f4ef;
    min-height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0 clamp(20px, 5.2vw, 120px) 6px;
    color: var(--fg);
    background: var(--ground);
    font-family: 'Helvetica Neue', Arial, sans-serif;
    overflow: clip;
    isolation: isolate;
  }
  .tour :global(::selection) {
    background: #52545e;
    color: white;
  }
  .tour button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition:
      background 0.16s ease,
      color 0.16s ease;
  }
  .tour button:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 4px;
  }
  .tour button:disabled {
    opacity: 0.7;
  }
  header,
  .stage,
  footer {
    width: min(100%, 1440px);
  }
  header,
  .toplinks,
  .brand,
  .chapter,
  .origin,
  .controls,
  .footnote,
  .filename,
  .filename > .file {
    display: flex;
    align-items: center;
  }
  header {
    height: clamp(68px, 9vh, 100px);
    flex: none;
    justify-content: space-between;
    border-bottom: 1px solid #ffffff1f;
    z-index: 2;
  }
  .brand {
    gap: 11px !important;
    letter-spacing: -0.043em;
    font-size: 20px;
    font-weight: 600;
  }
  .brand svg {
    color: #bbf6dc;
  }
  .toplinks {
    gap: 32px;
    font-size: 14px;
    color: #c6cacf;
  }
  .toplinks button:hover,
  .text-btn:hover,
  .footnote button:hover,
  .filename button:hover {
    color: var(--accent);
  }
  .toplinks button {
    min-height: 44px;
  }
  .pg {
    font: 12px var(--font-mono);
    color: #98a3aa;
  }
  .stage {
    flex: 1;
    display: grid;
    grid-template-columns: 42% 54%;
    grid-template-rows: 1fr auto;
    column-gap: 4%;
    position: relative;
    padding: clamp(14px, 2.4vh, 45px) 0;
  }
  .story {
    grid-area: 1/1;
    align-self: center;
    z-index: 1;
  }
  .chapter {
    font: 600 12px/1.3 var(--font-mono);
    text-transform: uppercase;
    letter-spacing: 0.13em;
    color: var(--accent);
    gap: 10px;
    margin-bottom: clamp(14px, 2.7vh, 38px);
  }
  .dash {
    width: 24px;
    height: 2px;
    background: currentColor;
  }
  h1 {
    font-size: clamp(48px, min(5.1vw, 8vh), 90px);
    line-height: 1.01;
    font-weight: 500;
    letter-spacing: -0.058em;
    text-wrap: pretty;
    max-width: 12em;
  }
  h1 em {
    font-family: Georgia, 'Times New Roman', serif;
    color: #bdfccc;
    font-style: italic;
    letter-spacing: -0.064em;
    white-space: nowrap;
    font-size: 1.07em;
  }
  .detail h1 {
    font-size: clamp(43px, min(4.5vw, 7.2vh), 80px);
    text-wrap: balance;
  }
  .words p {
    font-size: clamp(17px, 1.35vw, 22px);
    max-width: 25em;
    line-height: 1.5;
    color: #bac1c7;
    letter-spacing: -0.012em;
    margin-top: clamp(14px, 2.3vh, 26px);
  }
  .sql {
    margin-top: clamp(16px, 2.8vh, 40px);
    display: flex;
    align-items: flex-end;
    column-gap: 22px;
  }
  code {
    font: 500 clamp(16px, 1.42vw, 22px)/1.57 var(--font-mono);
    letter-spacing: -0.035em;
    color: #eff1ea;
  }
  code span {
    color: #b4a1ef;
  }
  code b {
    color: var(--accent);
    font-weight: 550;
  }
  .swap:hover {
    background: #ffffff19;
  }
  .swap {
    padding: 7px 11px;
    border: 1px solid #ffffff36;
    border-radius: 6px;
    line-height: 1.2;
    font-size: 14px;
    color: #e3e7e7;
    margin-bottom: -2px;
  }
  .origin,
  .failure {
    font-size: 13px;
    gap: 8px;
    color: #9da6ac;
    margin-top: 9px;
  }
  .failure {
    color: #ffc99d;
  }
  .origin {
    flex-wrap: wrap;
    row-gap: 0;
  }
  .origin button {
    margin-left: 4px;
  }
  .origin i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #a2abb2;
  }
  .origin .live {
    background: #85f3bd;
  }
  .origin button,
  .retry {
    color: #dde7e6;
    text-decoration: underline;
    text-decoration-color: #616863;
    text-underline-offset: 4px;
    min-height: 30px;
  }
  .origin button:hover {
    color: #fff;
    text-decoration-color: #fff;
  }
  .controls {
    grid-area: 2/1;
    gap: 12px;
    align-self: start;
    margin-top: clamp(16px, 2.8vh, 40px);
    z-index: 1;
  }
  .primary,
  .round,
  .text-btn {
    height: 50px;
    font-size: 16px;
    letter-spacing: -0.02em;
  }
  .primary {
    padding: 0 24px;
    border-radius: 30px;
    background: var(--accent);
    color: #0a1a14;
    font-weight: 600;
    min-width: 148px;
  }
  .primary:hover {
    background: #fff;
  }
  .text-btn {
    padding: 0 13px;
    color: #d4d8d8;
  }
  .round {
    border-radius: 50%;
    border: 1px solid #ffffff3b;
    width: 50px;
  }
  .round:hover {
    background: #ffffff15;
  }
  .view {
    position: relative;
    grid-area: 1/2/3/3;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: 12px;
  }
  .disc {
    width: min(100%, 59svh, 740px);
    position: relative;
  }
  .legend {
    text-align: center;
    color: #a6afb7;
    font-size: 13px;
    line-height: 1.48;
  }
  .detail .disc {
    position: absolute;
    inset: auto;
    mask-image: radial-gradient(ellipse, #000 66%, transparent 84%);
    pointer-events: none;
  }
  .window {
    width: 100%;
    position: relative;
    border: 1px solid #fff2;
    background: #161a1eeb;
    box-shadow: 0 24px 60px #0004;
    border-radius: 15px;
    overflow: hidden;
  }
  .filename {
    justify-content: space-between;
    padding: 13px 22px;
    gap: 8px;
    color: #d4d8de;
    border-bottom: 1px solid #ffffff1a;
    font: 13px var(--font-mono);
  }
  .filename > .file {
    gap: 10px;
  }
  .filename button.file {
    font: inherit;
    min-height: 30px;
  }
  .filename .step-into {
    min-height: 30px;
    color: #acb6be;
    font:
      14px Arial,
      sans-serif;
  }
  .source {
    --plain: #d5d9de;
    --edge: var(--accent);
    --mark: color-mix(in srgb, var(--accent) 10%, transparent);
    --func: #a6c8ff;
    --keyword: #c2a8ff;
    --number: #838e97;
    --comment: #89959c;
    --constant: #f6bf8c;
    --code-font: clamp(14px, 1.11vw, 17px);
    --code-spacing: 1.85;
    background: #101418;
    padding: clamp(20px, 4.4vh, 52px) 0;
  }
  .value {
    padding: 24px 28px 28px;
    border-top: 1px solid #ffffff13;
  }
  .value strong {
    font: 600 clamp(17px, 1.3vw, 23px)/1.25 var(--font-mono);
    color: var(--accent);
  }
  .value p {
    color: #d1d6dc;
    font-size: clamp(16px, 1.13vw, 19px);
    line-height: 1.47;
    max-width: 37em;
    margin-top: 10px;
  }
  .result {
    display: flex;
    justify-content: space-between;
    padding: 17px 26px;
    gap: 10px;
    flex-wrap: wrap;
    border-top: 1px solid #ffffff1a;
    font: 15px var(--font-mono);
  }
  .result small {
    display: block;
    color: #9da6ac;
    font-size: 11px;
    letter-spacing: 0.07em;
    margin-bottom: 3px;
  }
  .result div:first-child {
    color: var(--accent);
  }
  footer {
    z-index: 1;
  }
  .stops {
    display: flex;
    gap: 6px;
  }
  .stops button {
    flex: 1;
    position: relative;
    height: 54px;
    color: #a3aab1;
    justify-content: flex-start;
    padding-top: 6px;
    min-width: 0;
  }
  .rule {
    height: 3px;
    position: absolute;
    inset: 0 0 auto;
    background: #ffffff25;
    overflow: hidden;
  }
  .stops button[aria-current],
  .stops button:hover,
  .stops button[aria-current] .index {
    color: var(--swatch);
  }
  .stops button:is([aria-current], :hover) .rule {
    background: var(--swatch);
  }
  .rule.advancing::after {
    position: absolute;
    inset: 0;
    content: '';
    background: #15171ae3;
    animation: tick var(--duration) linear forwards;
  }
  .index {
    font: 12px var(--font-mono);
    color: #717e87;
  }
  .step-title {
    font-size: 14px;
  }
  .footnote {
    justify-content: space-between;
    font-size: 13px;
    color: #8f9ca5;
    min-height: 32px;
    gap: 18px;
  }
  .footnote button {
    color: #e0e5e6;
    flex: none;
    min-height: 38px;
  }
  @keyframes tick {
    to {
      transform: translateX(100%);
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .window {
      animation: land 0.65s var(--arrival) cubic-bezier(0.18, 0.72, 0.28, 1) backwards;
    }
    .value {
      animation: reveal 0.5s calc(var(--arrival) + 0.42s) backwards;
    }
    .value strong {
      display: block;
      animation: reveal 0.28s backwards;
    }
  }
  @keyframes land {
    0% {
      transform: scale(0.4);
      opacity: 0;
    }
    100% {
      transform: none;
      opacity: 1;
    }
  }
  @keyframes reveal {
    from {
      transform: translateY(6px);
      opacity: 0;
    }
    to {
      transform: none;
      opacity: 1;
    }
  }
  @media (width < 1080px) {
    .tour {
      padding-inline: 3.7vw;
    }
    .step-title {
      font-size: 13px;
    }
    .index {
      display: none;
    }
    .stage {
      grid-template-columns: 41% 56%;
      column-gap: 3%;
    }
    .swap {
      font-size: 12px;
    }
    .sql {
      column-gap: 12px;
    }
    .detail h1 {
      font-size: 44px;
    }
    .value {
      padding: 20px;
    }
  }
  @media (width >= 800px) and (height < 760px) {
    .stage {
      padding-block: 14px;
    }
    .story .chapter {
      margin-bottom: 13px;
    }
    .words p {
      font-size: 16px;
      margin-top: 12px;
    }
    h1,
    .detail h1 {
      font-size: clamp(38px, 6.8vh, 54px);
    }
    .sql {
      margin-top: 16px;
    }
    .controls {
      margin-top: 16px;
    }
    header {
      height: 60px;
    }
    .tour {
      padding-bottom: 0;
    }
    .footnote {
      font-size: 12px;
    }
    .stops button {
      height: 42px;
    }
  }
  @media (width < 800px) {
    .tour {
      padding: 0 22px 4px;
    }
    header {
      height: 60px;
    }
    .brand {
      font-size: 17px;
    }
    .brand svg {
      width: 25px;
    }
    .pg {
      display: none;
    }
    .toplinks button {
      font-size: 13px;
      gap: 5px;
    }
    .stage {
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: stretch;
      padding: 16px 0 12px;
      gap: 11px;
      max-width: 560px;
    }
    .story {
      align-self: stretch;
    }
    .chapter {
      font-size: 10px;
      margin-bottom: 10px;
    }
    .words p {
      margin-top: 11px;
      line-height: 1.37;
      font-size: 16px;
      max-width: 34em;
    }
    h1,
    .detail h1 {
      font-size: clamp(36px, 9.3vw, 53px);
      line-height: 1.02;
      max-width: 12em;
    }
    .sql {
      margin-top: 14px;
      column-gap: 18px;
    }
    .sql code {
      font-size: 16px;
      line-height: 1.42;
    }
    .origin {
      font-size: 12px;
      margin: 4px 0 -4px;
    }
    .sql .swap {
      min-height: 38px;
      font-size: 13px;
    }
    .view {
      gap: 6px;
      flex: 1;
    }
    .stage:not(.detail) .chapter {
      display: none;
    }
    .disc {
      width: clamp(215px, min(82vw, 32svh), 395px);
    }
    .legend {
      font-size: 12px;
      line-height: 1.34;
    }
    .controls {
      margin-top: 0;
      align-self: center;
      gap: 10px;
    }
    .primary,
    .round,
    .text-btn {
      height: 44px;
      font-size: 15px;
    }
    .round {
      width: 44px;
    }
    .text-btn {
      padding: 0 7px;
    }
    .primary {
      padding: 0 18px;
      min-width: 128px;
    }
    .stops {
      gap: 4px;
    }
    .stops button {
      justify-content: center;
      height: 39px;
    }
    .step-title {
      display: none;
    }
    .index {
      display: inline;
      font-size: 12px;
    }
    .footnote {
      font-size: 11.5px;
      line-height: 1.3;
      gap: 10px;
    }
    .footnote button {
      font-size: 12px;
    }
    .footnote :global(svg) {
      display: none;
    }
    .source {
      padding: 14px 0;
      --code-font: 12px;
      --code-spacing: 1.5;
    }
    .filename {
      padding: 7px 13px;
      font-size: 11px;
    }
    .filename button.step-into {
      font-size: 12px;
    }
    .value {
      padding: 14px;
    }
    .value p {
      font-size: 15px;
      line-height: 1.4;
      margin-top: 5px;
    }
    .value strong {
      font-size: 15px;
    }
    .window {
      border-radius: 10px;
    }
    .result {
      font-size: 13px;
      padding: 12px 14px;
      gap: 6px;
    }
    .result div:last-child {
      flex-basis: 100%;
      display: flex;
      align-items: baseline;
      gap: 12px;
    }
    .result small {
      font-size: 9px;
    }
  }
  @media (width < 800px) and (height < 760px) {
    .stage {
      padding-top: 12px;
      gap: 9px;
    }
    .controls {
      order: -1;
    }
    .detail .view {
      min-height: 268px;
    }
    .story {
      order: -2;
    }
    .story .words p {
      font-size: 15px;
    }
    .disc {
      width: 218px;
    }
    .sql {
      margin-top: 9px;
    }
    .detail .controls {
      position: sticky;
      top: 0;
      padding: 6px 0;
      background: var(--ground);
      align-self: stretch;
      justify-content: center;
    }
  }
  @media (width < 365px) {
    .tour {
      padding-inline: 15px;
    }
    .footnote {
      flex-wrap: wrap;
      gap: 0;
    }
    .sql {
      gap: 10px;
    }
  }
</style>
