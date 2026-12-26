<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import type { Pair, Side } from '#lib/debugger/Experiments.ts';
  import { count } from '#lib/figures/Format.ts';
  import CostExpression from '#lib/limit/CostExpression.svelte';
  import type { Experiment } from '#lib/limit/Experiment.svelte.ts';
  import RecordedCalls from './RecordedCalls.svelte';
  import type { PreviewRun } from './TraceChart.ts';

  let {
    runs,
    demo,
    position = $bindable(),
  }: {
    readonly runs: Pair<PreviewRun>;
    readonly demo: Experiment;
    position: number;
  } = $props();

  const sides = [0, 1] as const;
  const run = $derived(runs[demo.side]);
  const check = $derived(run.checks[position]);
  const last = $derived(position === run.checks.length - 1);
  let playing = $state(false);
  const delay = 7200;

  const select = (side: Side) => {
    playing = false;
    demo.error = '';
    demo.side = side;
    position = 0;
  };

  const move = (by: number) => {
    playing = false;
    position = Math.max(0, Math.min(run.checks.length - 1, position + by));
  };

  const toggle = () => {
    if (last) position = 0;
    playing = !playing;
  };

  const inspect = () => {
    playing = false;

    if (check) void demo.openExample(demo.side, check.event);
  };

  $effect(() => {
    if (!playing || last) return;
    const at = position;
    const end = run.checks.length - 1;

    const timer = setTimeout(() => {
      position = at + 1;

      if (position === end) playing = false;
    }, delay);

    return () => clearTimeout(timer);
  });

  $effect(() => {
    if (demo.busy) playing = false;
  });

  const pauseWhenHidden = () => {
    if (document.hidden) playing = false;
  };
</script>

<svelte:document onvisibilitychange={pauseWhenHidden} />
<section
  class="preview"
  aria-label="Compare two recorded queries"
>
  <div class="top">
    <h2>Why did 34 orders take less work than 33?</h2>
    <a
      class="source"
      href="how-it-works#recording"
      title="How to read this recording"
    >
      Recorded example
      <Icon
        name="info"
        size={15}
      />
    </a>
  </div>
  <div
    class="choices"
    role="group"
    aria-label="Choose a LIMIT"
  >
    {#each sides as side (side)}
      {const item = $derived(runs[side])}
      <button
        class={['pick', side === 0 ? 'id' : 'date']}
        aria-pressed={side === demo.side}
        onclick={() => select(side)}
        disabled={demo.busy}
      >
        <code>LIMIT {item.limit}</code>
        <span>{count(item.checked)} orders checked</span>
      </button>
    {/each}
  </div>
  {#if check}
    <div class="player">
      <div class="film">
        <button
          class="plot"
          disabled={demo.busy}
          onclick={inspect}
          aria-label="Open the full recording at this comparison"
          title="Open the full recording"
        >
          <RecordedCalls
            chart={run.chart}
            limit={run.limit}
            decision={check.event}
            compact
          />
        </button>
        <div class="controls">
          <button
            class="square"
            aria-label="Previous comparison"
            disabled={demo.busy || position === 0}
            onclick={() => move(-1)}
          >
            <Icon name="left" />
          </button>
          <button
            class="play"
            disabled={demo.busy}
            onclick={toggle}
          >
            <Icon
              name={playing ? 'pause' : last ? 'run' : 'play'}
              size={15}
            />
            {playing ? 'Pause' : last ? 'Replay' : position === 0 ? 'Watch the code' : 'Continue'}
          </button>
          <button
            class="square"
            aria-label="Next comparison"
            disabled={demo.busy || last}
            onclick={() => move(1)}
          >
            <Icon name="right" />
          </button>
        </div>
      </div>
      <div class="location">
        <span>{check.file}<span class="fn">{' '}· {check.fn}()</span></span>
        <span>Check {position + 1} of {run.checks.length}</span>
      </div>
      <div class="snippet">
        {#key check.event + '-' + demo.side}
          <div class="line">
            <span>{check.line}</span><CostExpression
              expression={check.expression}
              operator={check.operator}
              animate={playing}
            />
          </div>
          <div class="math">
            <div class={check.dateFirst ? 'second' : 'first'}>
              <span>{check.dateFirst ? 'By date' : 'By ID'}</span><code>{check.left}</code>
            </div>
            <code>{check.operator}</code>
            <div class={check.dateFirst ? 'first' : 'second'}>
              <span>
                {check.dateFirst ? 'By ID' : 'By date'}{check.operator === '>' ? ' + 1%' : ''}
              </span><code>{check.right}</code>
            </div>
            <code class="truth">→ {String(check.passed)}</code>
          </div>
          {#if playing}
            <div
              class="meter"
              style:--delay={delay + 'ms'}
            ></div>
          {/if}
        {/key}
      </div>
      <div
        class="meaning"
        aria-live="polite"
      >
        <h3>{check.title}</h3>
        <p>
          {#if position === 0}
            {check.passed
              ? 'Yes, just barely. Postgres expects to do less work by finding recent orders by date and sorting them. Try LIMIT 33.'
              : 'No. Postgres expects to find 33 matches quickly in ID order. Try LIMIT 34 to see this comparison change.'}
          {:else if last && demo.side === 0}
            No. Postgres chooses the ID index. It skips {count(run.checked - run.limit)} old orders
            before finding a match.
          {:else}
            {check.text}
          {/if}
        </p>
      </div>
      <div class="footer">
        <span>Event {count(check.event + 1)} of {count(run.chart.events)}</span>
        <button
          class="deep"
          onclick={inspect}
          disabled={demo.busy}
        >
          {demo.busy && demo.openingExample ? 'Opening…' : 'Step through code'}<Icon
            name="expand"
            size={16}
          />
        </button>
      </div>
      {#if demo.error && demo.openingExample}
        <p
          role="alert"
          class="alert"
        >
          {demo.error}
        </p>
      {/if}
    </div>
  {/if}
</section>

<style>
  .preview {
    min-width: 0;
    --inset: 23px;
  }
  .top,
  .controls,
  .film,
  .location,
  .footer,
  .deep,
  .source,
  .pick,
  .play,
  .math {
    display: flex;
    align-items: center;
  }
  .top,
  .location,
  .footer,
  .pick {
    justify-content: space-between;
  }
  .top {
    gap: 10px 18px;
    flex-wrap: wrap;
    margin-bottom: 15px;
  }
  h2 {
    font-size: clamp(19px, 1.56vw, 23px);
    line-height: 1.16;
    font-weight: 625;
    letter-spacing: -0.65px;
    text-wrap: balance;
  }
  .source,
  .footer,
  .location {
    font-size: 13px;
    color: var(--muted);
  }
  .source {
    min-height: 28px;
    gap: 6px;
    white-space: nowrap;
    letter-spacing: -0.1px;
  }
  .source:hover,
  .deep:hover {
    color: var(--accent);
  }
  .choices {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 11px;
  }
  .id {
    --tone: var(--first);
  }
  .date {
    --tone: var(--second);
  }
  .pick {
    gap: 4px 12px;
    flex-wrap: wrap;
    text-align: left;
    min-width: 0;
    padding: 13px 15px;
    min-height: 61px;
    border-radius: 9px;
    border: 1px solid var(--stroke);
    background: var(--base);
  }
  .pick:hover {
    border-color: var(--tone);
  }
  .pick code {
    font: 600 clamp(15px, 1.24vw, 18px)/1.3 var(--mono);
    letter-spacing: -0.6px;
  }
  .pick span {
    font-size: 14px;
    color: var(--body-text);
    letter-spacing: -0.25px;
  }
  .pick[aria-pressed='true'] {
    border-color: var(--tone);
    background: color-mix(in srgb, var(--tone) 7%, var(--base));
  }
  .pick[aria-pressed='true'] code {
    color: var(--tone);
  }
  .player {
    background: var(--shade);
    border: 1px solid var(--stroke);
    border-radius: 13px;
    overflow: clip;
    padding: 0 var(--inset);
    box-shadow: 0 12px 48px #00000023;
  }
  .film {
    gap: 22px;
    padding: 18px 0 16px;
  }
  .plot {
    min-width: 0;
    flex: 1;
    --graph-height: clamp(57px, 5vw, 85px);
    border-radius: 3px;
  }
  .plot:hover {
    filter: brightness(1.2);
  }
  .plot:focus-visible {
    outline-offset: 3px;
  }
  .controls {
    gap: 5px;
  }
  .controls .square {
    border: 1px solid var(--rule);
    height: 40px;
    width: 35px;
    background: var(--panel);
  }
  .controls .square:hover:enabled {
    background: var(--raised);
  }
  .play {
    justify-content: center;
    border-radius: 7px;
    min-height: 40px;
    width: 153px;
    gap: 8px;
    font-size: 15px;
    letter-spacing: -0.25px;
    font-weight: 680;
    background: var(--accent);
    color: #08241b;
  }
  .play:hover:enabled {
    background: var(--accent-hover);
  }
  .location {
    font: 500 12.5px/1.3 var(--mono);
    letter-spacing: -0.3px;
    gap: 8px;
    border-top: 1px solid var(--rule);
    padding: 14px 0 11px;
  }
  .fn {
    color: var(--func);
  }
  .snippet {
    position: relative;
    background: var(--mark);
    border-left: 3px solid var(--gold);
    margin-inline: calc(-1 * var(--inset));
    padding: 14px var(--inset) 14px calc(var(--inset) - 3px);
    font: 500 clamp(13.5px, 1.04vw, 16px)/1.54 var(--mono);
    letter-spacing: -0.26px;
  }
  .line {
    display: grid;
    grid-template-columns: 3ch minmax(0, 1fr);
    align-items: baseline;
    gap: 13px;
  }
  .line span {
    color: var(--gold);
    font-size: 0.92em;
  }
  .math {
    align-items: flex-end;
    font-weight: 550;
    gap: 9px;
    color: var(--muted);
    padding-left: calc(3ch + 13px);
    margin-top: 7px;
  }
  .math div span {
    display: block;
    font: 550 13px/1.35 var(--font-sans);
    letter-spacing: -0.05px;
  }
  .truth {
    color: var(--ink);
    font-weight: 550;
  }
  .meaning {
    padding: 16px 0 14px;
    min-height: 110px;
  }
  h3 {
    font-size: 18px;
    line-height: 1.25;
    font-weight: 620;
    letter-spacing: -0.35px;
  }
  .meaning p {
    color: var(--body-text);
    font-size: 16px;
    line-height: 1.44;
    margin-top: 6px;
    max-width: 65ch;
  }
  .footer {
    border-top: 1px solid var(--rule);
    min-height: 48px;
    gap: 8px;
  }
  .deep {
    color: var(--ink);
    gap: 8px;
    font-size: 14.5px;
    font-weight: 550;
    min-height: 44px;
  }
  .alert {
    margin: 0 0 12px;
  }

  .meter {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 2px;
    background: var(--gold);
    transform-origin: left;
    animation: sweep var(--delay) linear forwards;
  }
  @keyframes sweep {
    from {
      transform: scaleX(0);
    }
    to {
      transform: scaleX(1);
    }
  }
  @keyframes step {
    from {
      opacity: 0.34;
      transform: translateY(-3px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .line,
    .math {
      animation: step 0.22s ease-out;
    }
    .math {
      animation-duration: 0.46s;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .meter {
      animation: none;
    }
  }
  @media (max-width: 1140px) and (min-width: 901px) {
    .preview {
      --inset: 17px;
    }
    .pick {
      flex-direction: column;
      align-items: start;
      padding-block: 10px;
    }
    .source {
      font-size: 12px;
    }
    .top {
      gap: 4px 10px;
    }
    h2 {
      font-size: 18px;
    }
    .line {
      gap: 8px;
    }
    .snippet {
      font-size: 13px;
    }
    .film {
      gap: 13px;
    }
    .fn {
      display: none;
    }
  }
  @media (max-width: 630px) {
    .preview {
      --inset: 16px;
    }
    h2 {
      font-size: 21px;
      max-width: 30ch;
    }
    .top {
      gap: 4px 10px;
      margin-bottom: 10px;
    }
    .source {
      font-size: 13px;
    }
    .choices {
      gap: 8px;
      margin-bottom: 9px;
    }
    .pick {
      flex-direction: column;
      align-items: start;
      padding: 9px 12px;
      gap: 3px;
    }
    .pick span {
      font-size: 13px;
    }
    .pick code {
      font-size: 16px;
    }
    .film {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
      padding: 13px 0;
    }
    .plot {
      --graph-height: 61px;
      width: 100%;
    }
    .play {
      flex: 1;
      min-width: 0;
      min-height: 42px;
    }
    .controls {
      gap: 7px;
    }
    .controls .square {
      width: 44px;
      height: 42px;
    }
    .location {
      font-size: 12.5px;
      padding: 11px 0;
    }
    .fn {
      display: none;
    }
    .snippet {
      font-size: clamp(12.5px, 3.6vw, 15px);
      padding-block: 11px;
      letter-spacing: -0.3px;
    }
    .line {
      gap: 8px;
      line-height: 1.55;
      min-height: 3.1em;
    }
    .math div span {
      font-size: 12px;
    }
    .math {
      font-size: 14px;
      margin-top: 5px;
      gap: 7px;
      padding-left: calc(3ch + 8px);
    }
    .meaning {
      padding: 14px 0 12px;
      min-height: 135px;
    }
    h3 {
      font-size: 16.5px;
    }
    .meaning p {
      font-size: 15px;
      line-height: 1.42;
    }
    .footer {
      font-size: 12.5px;
    }
    .deep {
      font-size: 14px;
      gap: 6px;
    }
  }
  @media (max-width: 370px) {
    .preview {
      --inset: 12px;
    }
    .pick {
      padding-inline: 9px;
      min-height: 56px;
    }
    .pick span {
      font-size: 12px;
    }
    .math {
      gap: 5px;
      font-size: 13px;
      padding-left: 0;
    }
    .footer {
      font-size: 11.5px;
    }
    .deep {
      font-size: 13px;
      gap: 5px;
    }
  }
</style>
