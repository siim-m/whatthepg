<script lang="ts">
  import { maxLimit } from '#lib/chapters/LimitCliff.ts';
  import Icon from '#lib/controls/Icon.svelte';
  import Editor from '#lib/debugger/Editor.svelte';
  import { count, plural } from '#lib/figures/Format.ts';
  import type { Experiment } from './Experiment.svelte.ts';
  import { ms, queryLimit } from './Model.ts';
  import Results from './Results.svelte';
  import RunList from './RunList.svelte';

  const { demo, writing }: { readonly demo: Experiment; readonly writing: boolean } = $props();
  const work = $derived(demo.workspace);
  const draft = $derived(work.sheet);
  const history = $derived(writing ? demo.queries : demo.limits);
  const selected = $derived(history.selected);
  const output = $derived(selected && writing ? history.open(selected) : undefined);

  const matchesInput = $derived(!!selected && demo.limit === queryLimit(selected.sql));

  const valid = $derived(
    demo.limit !== undefined &&
      Number.isInteger(demo.limit) &&
      demo.limit >= 1 &&
      demo.limit <= maxLimit
  );

  const problem = $derived(
    writing
      ? draft.problem || (!draft.changed ? draft.result?.run.reply.error?.message : undefined)
      : demo.error
  );

  const reset = (empty: boolean) => {
    if (!work.edited && draft.pristine) void demo.reset(empty);
    else demo.panel = empty ? 'empty' : 'reset';
  };

  const nudge = (delta: number) => {
    const candidate = (demo.limit ?? 34) + delta;
    demo.limit = Math.max(1, Math.min(maxLimit, candidate));
  };
</script>

<div class="work-area">
  {#if !writing}
    <button
      class="text-link back"
      disabled={demo.busy}
      onclick={demo.back}
    >
      <Icon
        name="left"
        size={17}
      />Back to walkthrough
    </button>
  {/if}
  <div class="heading">
    <div>
      <h1 tabindex="-1">{writing ? 'Your SQL' : 'Try another LIMIT'}</h1>
      {#if writing}
        <p>
          Try the sample shop or create your own tables. Postgres runs the whole script in order.
          You can see the last statement’s result and step through the code that ran it.
        </p>
      {:else}
        <p>
          {demo.limit === 1 && !matchesInput
            ? 'How many orders will Postgres check for just one match?'
            : 'Each query runs on a fresh copy of the same shop.'}
        </p>
      {/if}
    </div>
    {#if writing}
      <div class="tools">
        <button
          class="quiet"
          disabled={demo.busy}
          onclick={() => reset(!work.empty)}
        >
          {work.empty ? 'Load sample shop' : 'Start empty'}
        </button>
        <button
          class="secondary"
          disabled={demo.busy}
          onclick={() => reset(work.empty)}
        >
          <Icon
            name="run"
            size={14}
          />Reset
        </button>
      </div>
    {/if}
  </div>
  <div class="layout">
    <div class="left-pane">
      {#if writing}
        <div class="draft">
          <Editor
            desk={work}
            {reset}
            showTables={() => (demo.panel = 'tables')}
            single={demo.runDraft}
          />
        </div>
        {#if demo.replaced && draft.sql === demo.replaced.after}
          <button
            class="text-link"
            disabled={demo.busy}
            onclick={demo.undoLoad}
          >
            <Icon
              name="left"
              size={15}
            />Restore previous draft
          </button>
        {/if}
        {#if problem}
          <div
            class="alert"
            role="alert"
          >
            <strong>{problem}</strong>
            {#if !draft.changed && draft.result?.run.reply.error?.hint}
              <p>{draft.result.run.reply.error.hint}</p>
            {/if}
            {#if !draft.changed && draft.result?.run.reply.error}
              <pre>{draft.result.run.sql}</pre>
            {/if}
            <button
              class="text-link"
              onclick={() => (demo.panel = 'tables')}
            >
              Check the tables
              <Icon
                name="arrow"
                size={15}
              />
            </button>
          </div>
        {/if}
        {#if selected && output}
          <div class="plate results">
            <div class="plate-head">
              <strong>{selected.title}</strong>
              {#if demo.workspace.sheet.sql !== selected.sql || problem}
                <span>Earlier SQL</span>
              {/if}
              <span class="spacer"></span>
              {#if output.run.trace.eventCount}
                <button
                  class="watch"
                  onclick={() => demo.inspectRecord(history, selected)}
                >
                  <Icon
                    name="play"
                    size={14}
                  />Watch the code
                </button>
              {:else}
                <span>No recorded steps</span>
              {/if}
            </div>
            {#key output}<Results result={output} />{/key}
          </div>
        {/if}
      {:else}
        <div class="plate limit">
          <div class="plate-head">
            <strong>Recent orders</strong> <span class="spacer"></span
            ><button onclick={() => (demo.panel = 'sample')}>
              <Icon
                name="db"
                size={15}
              />Sample shop<Icon
                name="right"
                size={15}
              />
            </button>
          </div>
          <div class="statement">
            <code><b>SELECT</b> * <b>FROM</b> orders</code>
            <code><b>WHERE</b> placed_at &gt;= <span>'2025-09-08'</span></code>
            <code><b>ORDER BY</b> id</code>
            <div class="line">
              <code><b>LIMIT</b></code>
              <div class="number">
                <button
                  aria-label="Decrease limit"
                  disabled={demo.busy || demo.limit === 1}
                  onclick={() => nudge(-1)}
                >
                  −
                </button>
                <input
                  type="number"
                  aria-label="Limit"
                  inputmode="numeric"
                  min="1"
                  max={maxLimit}
                  bind:value={demo.limit}
                  disabled={demo.busy}
                  onkeydown={(e) => {
                    if (e.key === 'Enter' && valid) void demo.tryLimit();
                  }}
                />
                <button
                  aria-label="Increase limit"
                  disabled={demo.busy || demo.limit === maxLimit}
                  onclick={() => nudge(1)}
                >
                  +
                </button>
              </div>
              <code>;</code>
            </div>
          </div>
          <div class="action-row">
            {#if demo.stage}
              <div
                class="busy"
                role="status"
              >
                <span class="spinner"></span>{demo.progress}<button
                  class="quiet"
                  onclick={demo.stop}
                >
                  Stop
                </button>
              </div>
            {:else}
              <button
                class="big-action"
                disabled={!valid || demo.busy}
                onclick={() => demo.tryLimit()}
              >
                {valid ? 'Run LIMIT ' + demo.limit : 'Run query'}<Icon
                  name="arrow"
                  size={18}
                />
              </button>
              <span class={['guide', !valid && 'warn']}>
                {valid ? 'Choose 1–' + maxLimit : 'Enter a whole number from 1 to ' + maxLimit}
              </span>
            {/if}
          </div>
        </div>
        {#if problem}
          <div
            class="alert"
            role="alert"
          >
            {problem}
          </div>
        {/if}
        <div
          class="feedback"
          aria-live="polite"
        >
          {#if selected && matchesInput && selected.timing}
            <p class="result-time">
              {selected.title} took
              <strong class={selected.work.method === 'ID index' ? 'first' : 'second'}>
                {ms(selected.timing.ms)}
              </strong>
            </p>
            <p>
              Postgres used the
              {selected.work.method === 'Date index' ? 'date index' : selected.work.method}.
              {#if selected.work.checked !== undefined}
                It checked <strong>{count(selected.work.checked)}</strong> orders to return
                {plural(selected.work.returned, 'row', 'rows')}.
              {/if}
            </p>
          {:else if matchesInput && !selected?.live}
            <p>This is a saved recording. Run it here to measure it on this device.</p>
          {:else if demo.saved && !selected?.live}
            <p>
              The history starts with two saved recordings. Run a query here to measure it on this
              device.
            </p>
          {:else}
            <p>
              The switch at 34 depends on this shop’s data. Change the dates or the indexes and it
              can move or disappear.
            </p>
          {/if}
          {#if matchesInput && selected?.payload}
            <button
              class="text-link why"
              disabled={demo.busy}
              onclick={() => (demo.panel = 'reason')}
            >
              Why this plan?<Icon
                name="right"
                size={16}
              />
            </button>
          {/if}
        </div>
      {/if}
    </div>
    <RunList
      {demo}
      book={history}
    />
  </div>
</div>

<style>
  .work-area {
    padding: clamp(35px, 6.4vh, 74px) var(--outer) 55px;
    width: min(100%, 1330px);
    margin-inline: auto;
  }
  .heading,
  .tools,
  .line,
  .number,
  .action-row {
    display: flex;
    align-items: center;
  }
  .heading {
    gap: 15px;
    justify-content: space-between;
    margin-bottom: 26px;
  }
  .back {
    margin: -12px 0 11px -4px;
  }
  .heading h1 {
    font-size: clamp(31px, 3vw, 46px);
    font-weight: 650;
    letter-spacing: -0.045em;
    line-height: 1.18;
  }
  .heading p {
    max-width: 67ch;
  }
  .heading p,
  .feedback {
    font-size: 16px;
    color: var(--muted);
    line-height: 1.5;
    margin-top: 8px;
  }
  .tools {
    gap: 9px;
    font-size: 15px;
  }
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
    align-items: start;
    gap: 26px;
  }
  .left-pane {
    min-width: 0;
  }
  .statement {
    padding: 24px 28px;
    font-size: clamp(16px, 1.3vw, 20px);
    line-height: 1.9;
    letter-spacing: -0.5px;
  }
  .statement code {
    display: block;
  }
  b {
    color: var(--keyword);
    font-weight: 520;
  }
  code span {
    color: var(--gold);
  }
  .line {
    gap: 10px;
    margin-top: 10px;
  }
  .number {
    border-radius: 8px;
    background: var(--panel);
    overflow: hidden;
    border: 1px solid #42505b;
    height: 42px;
  }
  .number button,
  input {
    height: 100%;
    width: 41px;
    font: 600 19px var(--mono);
    color: var(--accent);
  }
  .number button:enabled:hover {
    background: var(--raised);
  }
  .number input {
    width: 58px;
    color: var(--ink);
    appearance: textfield;
    text-align: center;
    border-inline: 1px solid var(--rule);
    background: var(--base);
    font-size: 17px;
  }
  .number input::-webkit-inner-spin-button,
  .number input::-webkit-outer-spin-button {
    appearance: none;
  }
  .action-row {
    gap: 16px;
    padding: 0 28px 25px;
    min-height: 73px;
    flex-wrap: wrap;
  }
  .guide {
    font-size: 14px;
    color: var(--soft);
  }
  .warn {
    color: var(--gold);
  }
  .feedback {
    max-width: 57ch;
    margin-top: 18px;
    font-size: 15px;
  }
  .feedback .why {
    color: var(--ink);
    margin-top: 5px;
  }
  .feedback strong:not(.first, .second) {
    color: var(--ink);
    font-weight: 620;
  }
  .result-time {
    color: var(--ink);
    font-size: 20px;
    letter-spacing: -0.4px;
    margin-bottom: 3px;
  }

  .draft {
    height: clamp(266px, 34vh, 395px);
    display: flex;
    flex-direction: column;
    border: 1px solid var(--stroke);
    border-radius: 12px;
    overflow: clip;
  }
  .draft :global(.editor) {
    border: none;
    flex: 1;
  }
  .draft :global(.editor .toolbar) {
    min-height: 50px;
  }
  .draft :global(.editor .command .primary) {
    min-height: 41px;
    padding-inline: 19px;
    font-size: 15px;
  }
  .results {
    display: flex;
    flex-direction: column;
    height: clamp(216px, 32vh, 420px);
    margin-top: 21px;
  }
  .results .plate-head button.watch {
    font-size: 14px;
    min-height: 36px;
    color: var(--accent);
    font-weight: 600;
  }
  .results .plate-head button.watch:hover {
    color: var(--ink);
  }
  .results .plate-head {
    min-height: 45px;
    padding-block: 6px;
  }
  .results:has(:global(table.explain)) {
    height: auto;
    max-height: 160vh;
  }
  .results:has(:global(table.explain)) :global(.rows) {
    flex-basis: auto;
    overscroll-behavior: auto;
  }
  .alert {
    margin-top: 15px;
    padding: 16px;
    background: #ff99880c;
    border: 1px solid #ffa29d52;
    border-radius: 9px;
  }
  .alert pre {
    margin: 8px 0;
    color: var(--muted);
    font-size: 13px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    max-height: 130px;
    overflow: auto;
  }
  @media (max-width: 1050px) {
    .layout {
      gap: 18px;
    }
    .statement {
      padding-inline: 20px;
    }
    .action-row {
      padding-inline: 20px;
    }
  }
  @media (max-width: 920px) {
    .layout {
      grid-template-columns: minmax(0, 1fr);
      gap: 25px;
    }
    .work-area {
      max-width: 715px;
    }
    .statement {
      font-size: clamp(14px, 3.8vw, 19px);
    }
  }
  @media (max-width: 650px) {
    .heading {
      align-items: flex-start;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 15px;
    }
    .tools {
      gap: 4px;
      margin-left: -7px;
    }
    .heading p {
      font-size: 15px;
      margin-top: 4px;
    }
    .work-area {
      padding-top: 23px;
    }
    .statement {
      padding: 14px;
      font-size: clamp(12.5px, 3.65vw, 16px);
      letter-spacing: -0.4px;
    }
    .action-row {
      padding: 5px 15px 16px;
      min-height: 61px;
      gap: 12px;
    }
    .action-row .big-action {
      font-size: 15px;
      min-height: 43px;
      padding-inline: 15px;
    }
    .feedback {
      font-size: 14px;
      margin-top: 12px;
    }
    .layout {
      gap: 18px;
    }
    .draft {
      height: 282px;
    }
    .guide {
      font-size: 13px;
    }
  }
</style>
