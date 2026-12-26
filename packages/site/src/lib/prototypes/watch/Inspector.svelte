<script lang="ts">
  import { untrack } from 'svelte';
  import { rowsRead } from '#lib/chapters/RowsRead.ts';
  import Dialog from '#lib/controls/Dialog.svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import { count, plural } from '#lib/figures/Format.ts';
  import Plans from '#lib/playground/Plans.svelte';
  import Rows from '#lib/playground/Rows.svelte';
  import { tables } from '#lib/playground/Shop.ts';
  import { scans } from '#lib/run/Look.ts';
  import About from './About.svelte';
  import Editor from './Editor.svelte';
  import { progress, type Example } from './Example.svelte.ts';
  import Replay from './Replay.svelte';
  import { examples } from './Workspace.svelte.ts';

  const { example }: { readonly example: Example } = $props();
  const work = untrack(() => example.workspace);
  const run = $derived(work.run);
  const reads = $derived(scans(run));
  const firstScan = $derived(reads[0]);
  const task = $derived(work.shop.task);
  const result = $derived(run.reply.results.at(-1));
  const preset = $derived(examples.findIndex((item) => item.sql === work.sql));
  const orderPair = $derived(preset === 0 || preset === 1);

  const method = $derived.by(() => {
    const kind = firstScan?.['Node Type'];

    if (kind === 'Index Scan') return 'Index lookup';

    if (kind === 'Seq Scan') return 'Table scan';

    return kind;
  });

  let view = $state<'rows' | 'plan'>('rows');
  let dialog = $state<'about' | 'schema' | 'output'>();
  const show = $derived(run.reply.error ? 'rows' : view);

  const pick = (at: number) => {
    const sql = examples[at]?.sql;

    if (sql === undefined) return;
    view = 'rows';
    work.keepDraft();
    work.sql = sql;
    work.submit();
  };
</script>

{#snippet plan()}
  {#if run.plans.length > 0}
    <p class="guide">
      Postgres compares plans by estimating how much work each one will take. The price is in its
      own units. A lower number means less work.
    </p>
  {/if}
  <Plans
    atlas={example.atlas}
    {run}
  />
{/snippet}
<section class="debug">
  <header>
    <div class="brand">
      <svg
        width="26"
        height="27"
        viewBox="0 0 26 27"
        aria-hidden="true"
      >
        <path
          fill="#6448d7"
          d="M1 1h8v25H1zM11 5h6v17h-6zM19 9l7 4.5-7 4.5z"
        />
      </svg>
      <h1>Watch your query</h1>
      <span>PostgreSQL 19.0</span>
    </div>
    <div class="actions">
      {#if work.shop.mayHaveChanged}
        <button
          onclick={work.shop.startOver}
          disabled={task.isRunning}
        >
          Reset tables
        </button>
      {/if}
      <button onclick={() => (dialog = 'schema')}>
        <Icon
          name="db"
          size={16}
        />
        <span>Sample shop</span><em>Tables</em>
      </button>
      <button
        onclick={() => (dialog = 'about')}
        aria-label="How it works"
      >
        <Icon
          name="info"
          size={16}
        />
        <span>How it works</span>
      </button>
    </div>
  </header>
  <div class="workspace">
    <div class="query">
      <div class="editor-panel">
        <div class="editor-bar">
          <div class="input-head">
            <code>SQL</code>
            <label>
              <select
                aria-label="Load and run an example"
                value={-1}
                onchange={(e) => {
                  pick(Number(e.currentTarget.value));
                  e.currentTarget.value = '-1';
                }}
                disabled={task.isRunning}
              >
                <option
                  value={-1}
                  disabled
                >
                  Examples
                </option>
                {#each examples as option, i (option.sql)}
                  <option value={i}>{option.title}</option>
                {/each}
              </select>
              <Icon
                name="down"
                size={14}
              />
            </label>
          </div>
          {#if task.isRunning}
            <button
              class="stop"
              onclick={work.stop}
            >
              <Icon
                name="stop"
                size={13}
              />Stop
            </button>
          {:else}
            <button
              class="run"
              onclick={work.submit}
              disabled={!work.sql.trim()}
              title="Run SQL (Ctrl or Cmd + Enter)"
            >
              <Icon
                name="play"
                size={14}
              />Run SQL
            </button>
          {/if}
        </div>
        <Editor {work} />
        <div class="editor-footer">
          {#if task.isRunning}
            <span>{progress(work.lab)}</span>
          {:else if task.failure}
            <span
              class="error"
              role="alert"
            >
              {task.failure}
            </span>
          {:else if work.draft !== undefined}
            <button onclick={work.restore}>Restore previous SQL</button>
            {#if work.edited}<span>Showing the previous run</span>{/if}
          {:else if work.shop.hasStartedOver}
            <span>Tables restored. Run your SQL to update the replay.</span>
          {:else if work.edited}
            <span>SQL changed. Run it to update the result and replay.</span>
          {:else if orderPair}
            <button
              disabled={task.isRunning}
              onclick={() => pick(1 - preset)}
            >
              <Icon
                name="run"
                size={14}
              />
              {preset === 0 ? 'Run with 42.0 instead' : 'Run with 42 instead'}
            </button>
          {:else}
            <span>
              {work.statements > 1
                ? 'Showing the last statement that ran.'
                : 'Your SQL runs in this tab.'}
            </span>
          {/if}
        </div>
      </div>
      <div class="output">
        <div class="output-bar">
          <div class="tabs">
            <button
              aria-pressed={show === 'rows'}
              onclick={() => (view = 'rows')}
            >
              Result
            </button>
            {#if !run.reply.error}
              <button
                aria-pressed={show === 'plan'}
                onclick={() => (view = 'plan')}
              >
                Plan
              </button>
            {/if}
          </div>
          <div class="actions">
            <span
              class="status"
              role="status"
            >
              <i class={{ live: run.isLive }}></i
              >{run.isLive ? (work.edited ? 'Last run here' : 'Ran in this tab') : 'Saved run'}
            </span>
            <button
              aria-label="Expand output"
              onclick={() => (dialog = 'output')}
            >
              <Icon
                name="expand"
                size={16}
              />
            </button>
          </div>
        </div>
        {#key run}
          <div class="result">
            {#if show === 'plan'}
              <div class="plan">
                {@render plan()}
              </div>
            {:else if run.reply.error || run.reply.notices.length || !result?.columns.length}
              <div class="message"><Rows {run} /></div>
            {:else}
              <table>
                <thead>
                  <tr>
                    {#each result.columns as col, i (i)}<th>{col.name}</th>{/each}
                  </tr>
                </thead>
                <tbody>
                  {#each result.rows.slice(0, 20) as row, i (i)}
                    <tr>
                      {#each row as value, j (j)}
                        <td>
                          {value === null
                            ? 'NULL'
                            : value.length > 240
                              ? value.slice(0, 238) + '…'
                              : value}
                        </td>
                      {/each}
                    </tr>
                  {:else}
                    <tr>
                      <td colspan={result.columns.length}>No matching rows</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            {/if}
          </div>
        {/key}
        <div class="summary">
          {#if run.reply.error}
            <span class="error">Postgres stopped here · {run.reply.error.routine}()</span>
          {:else}
            {#if result && result.columns.length > 0}
              <span>
                {show === 'rows' && result.rowCount > 20 && !run.reply.notices.length
                  ? 'First 20 of '
                  : ''}{plural(result.rowCount, 'row', 'rows')}
              </span>
            {/if}
            {#if firstScan}
              <span>{method}</span>
              {#if
                reads.length === 1 &&
                firstScan['Actual Loops'] === 1 &&
                ['Index Scan', 'Seq Scan'].includes(firstScan['Node Type'])
              }
                <span class="checked">{plural(rowsRead(run), 'row checked', 'rows checked')}</span>
              {/if}
            {/if}
          {/if}
        </div>
      </div>
    </div>

    {#key run}
      {#if run.trace.eventCount > 0 && run.trace.frames.count > 0}
        <Replay
          {run}
          {example}
          entry={work.entry}
          isLookup={work.isLookup}
        />
      {:else}
        <p class="empty">Postgres didn’t record any steps for this statement.</p>
      {/if}
    {/key}
  </div>
</section>
{#if dialog === 'about'}<About close={() => (dialog = undefined)} />{/if}
{#if dialog === 'schema'}
  <Dialog
    isOpen
    isSnug
    onClose={() => (dialog = undefined)}
  >
    {#snippet title()}Sample shop{/snippet}
    <div class="schema">
      <p>
        These are the two tables we generated for this example. Each order’s
        <code>user_id</code> points to a customer’s <code>id</code>. You can make your own tables
        here too. Reloading the page resets the database.
      </p>
      {#each tables as table (table.name)}
        <section>
          <h2>{table.name} <span>{count(table.rows)} rows to start</span></h2>
          {#each table.columns as col (col.name)}
            <div><code>{col.name}</code><code>{col.type}</code><span>{col.index ?? ''}</span></div>
          {/each}
        </section>
      {/each}
    </div>
  </Dialog>
{:else if dialog === 'output'}
  <Dialog
    isOpen
    onClose={() => (dialog = undefined)}
  >
    {#snippet title()}{show === 'rows' ? 'Query result' : 'Query plan'}{/snippet}
    <div class="expanded">
      <pre>{run.sql}</pre>
      {#if show === 'plan'}
        {@render plan()}
      {:else}
        <Rows
          {run}
          isWhole
        />
      {/if}
    </div>
  </Dialog>
{/if}

<style>
  .debug {
    --purple: #5939c5;
    --border: #e1e2e9;
    --muted: #686b7c;
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 690px;
    padding: 0 clamp(16px, 2.4vw, 48px) 6px;
    font:
      400 14px/1.35 system-ui,
      sans-serif;
    letter-spacing: -0.012em;
    color: #20222e;
    background: #f5f5f8;
  }
  header,
  .workspace {
    width: min(100%, 1700px);
    margin: 0 auto;
  }
  header,
  .brand,
  .actions,
  .debug button,
  .editor-bar,
  .input-head,
  .editor-footer,
  .output-bar,
  .tabs,
  .summary,
  .status,
  label {
    display: flex;
    align-items: center;
  }
  header {
    height: clamp(58px, 8vh, 78px);
    justify-content: space-between;
    flex: none;
  }
  .brand {
    gap: 12px;
  }
  .brand h1 {
    font-size: 19px;
    font-weight: 645;
    letter-spacing: -0.05em;
  }
  .brand span {
    margin-left: 7px;
    padding-left: 17px;
    border-left: 1px solid #d5d6dd;
    color: var(--muted);
    font: 12px var(--font-mono);
  }
  .actions {
    gap: 18px;
    color: #535569;
    font-size: 13px;
    font-weight: 500;
  }
  .actions em {
    display: none;
    font-style: normal;
  }
  .debug button {
    gap: 7px;
    min-height: 32px;
  }
  .debug button:hover {
    color: var(--purple);
  }
  .workspace {
    flex: 1;
    display: flex;
    flex-direction: column;
    background: white;
    border: 1px solid #d9dae3;
    box-shadow: 0 2px 6px #36364906;
    border-radius: 10px;
    overflow: hidden;
    min-height: 0;
  }
  .query {
    display: grid;
    grid-template-columns: 45% 55%;
    height: clamp(176px, 23svh, 260px);
    flex: none;
  }
  .editor-panel,
  .output {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .editor-panel {
    border-right: 1px solid var(--border);
  }
  .editor-bar,
  .output-bar {
    justify-content: space-between;
    height: 46px;
    flex: none;
    padding: 0 14px 0 18px;
    border-bottom: 1px solid var(--border);
  }
  .input-head {
    gap: 13px;
  }
  .input-head code {
    font: 650 13px var(--font-mono);
    color: #4b4d60;
    letter-spacing: 0.04em;
  }
  label {
    position: relative;
  }
  select {
    appearance: none;
    cursor: pointer;
    padding: 7px 18px 7px 10px;
    width: 92px;
    color: var(--muted);
    font-weight: 500;
    font-size: 13px;
  }
  label :global(svg) {
    position: absolute;
    right: 0;
    pointer-events: none;
    color: var(--muted);
  }
  .run,
  .stop {
    font-size: 13px;
    border-radius: 6px;
    background: var(--purple);
    color: white;
    padding: 0 15px 0 11px;
    font-weight: 550;
    box-shadow: 0 1px 2px #332c861f;
  }
  .debug .run:hover {
    background: #4526b1;
    color: white;
  }
  .stop {
    background: #fff0eb;
    color: #ad3720;
  }
  .run:disabled {
    opacity: 0.55;
  }
  .editor-footer,
  .summary {
    padding: 0 18px;
    min-height: 34px;
    gap: 14px;
    color: var(--muted);
    font-size: 12px;
  }
  .editor-footer button {
    font-weight: 550;
    color: var(--purple);
    font-size: 13px;
  }
  .editor-footer button:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .error {
    color: #aa371e;
  }
  .tabs {
    gap: 20px;
  }
  .tabs button {
    height: 46px;
    font-size: 13px;
    font-weight: 550;
    color: var(--muted);
  }
  .tabs [aria-pressed='true'] {
    color: var(--purple);
    box-shadow: inset 0 -2px var(--purple);
  }
  .status {
    font-size: 12px;
    gap: 6px;
    font-weight: 400;
  }
  .status i {
    width: 7px;
    height: 7px;
    border-radius: 100%;
    background: #a5a9b8;
  }
  .status .live {
    background: #159370;
  }
  .result {
    flex: 1;
    min-width: 0;
    overflow: auto;
    overscroll-behavior: contain;
  }
  table {
    width: 100%;
    text-align: left;
    font: 13px var(--font-mono);
    white-space: pre;
  }
  th {
    position: sticky;
    top: 0;
    background: #f8f8fb;
    color: #6b6e80;
    font-weight: 500;
  }
  th,
  td {
    padding: 8px 14px;
    border-bottom: 1px solid #ecedf2;
    border-right: 1px solid #ecedf2;
  }
  td:last-child,
  th:last-child {
    border-right: 0;
  }
  .summary {
    border-top: 1px solid #f1f1f4;
    flex-wrap: wrap;
    row-gap: 2px;
  }
  .summary .checked {
    font-weight: 620;
    color: #302851;
  }
  .summary span + span::before {
    content: '·';
    margin-right: 14px;
    color: #8f90a1;
  }
  .guide {
    font: 400 15px/1.45 var(--font-sans);
    color: #54576b;
    margin-bottom: 12px;
  }
  .message,
  .plan,
  .expanded,
  .empty {
    padding: 16px;
  }
  .expanded {
    overflow: auto;
  }
  .expanded pre {
    font-size: 14px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    padding: 10px;
    background: #f3f4f8;
    margin-bottom: 16px;
  }
  .schema {
    padding: 22px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
    overflow: auto;
  }
  .schema p {
    grid-column: 1/-1;
    font-size: 17px;
    line-height: 1.55;
    max-width: 45em;
  }
  .schema section {
    font-size: 14px;
  }
  .schema h2 {
    font-size: 19px;
    font-weight: 650;
    margin-bottom: 14px;
  }
  .schema h2 span {
    font-size: 14px;
    font-weight: 400;
    margin-left: 12px;
  }
  .schema section div {
    display: grid;
    grid-template-columns: 1fr 1.4fr 1fr;
    padding: 7px 0;
    border-top: 1px solid #e6e5ec;
  }
  .schema span {
    color: #60647b;
  }
  @media (width >= 820px) and (height < 750px) {
    .debug {
      min-height: 655px;
    }
    .query {
      height: 170px;
    }
    header {
      height: 54px;
    }
  }
  @media (width < 820px) {
    .debug {
      height: auto;
      min-height: 100%;
      padding: 0;
    }
    header {
      padding: 0 14px;
      height: 51px;
    }
    .brand {
      gap: 7px;
    }
    .brand h1 {
      font-size: 16px;
    }
    .brand svg {
      width: 21px;
    }
    .brand span,
    header .actions span {
      display: none;
    }
    .actions {
      gap: 12px;
    }
    .actions em {
      display: block;
    }
    .workspace {
      border-radius: 0;
      border-inline: none;
    }
    .query {
      display: flex;
      height: auto;
      flex-direction: column;
    }
    .editor-panel {
      border-right: none;
      border-bottom: 1px solid var(--border);
    }
    .output {
      height: 136px;
    }
    .output:has(.message) {
      height: 200px;
    }
    .editor-bar,
    .output-bar {
      height: 41px;
      padding: 0 13px;
    }
    .tabs button {
      height: 41px;
    }
    .editor-footer,
    .summary {
      padding: 0 14px;
      gap: 8px;
      min-height: 29px;
      font-size: 11.5px;
    }
    .summary .checked {
      font-weight: 620;
      color: #302851;
    }
    .summary span + span::before {
      margin-right: 8px;
    }
    th,
    td {
      padding: 6px 12px;
      font-size: 12px;
    }
    .schema {
      grid-template-columns: 1fr;
      padding: 18px;
    }
    .schema section {
      font-size: 12px;
    }
    .result {
      overscroll-behavior: auto;
    }
  }
</style>
