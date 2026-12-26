<script lang="ts">
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import About from './About.svelte';
  import { Desk } from './Desk.svelte.ts';
  import Editor from './Editor.svelte';
  import { options } from './Experiments.ts';
  import Output from './Output.svelte';
  import Replay from './Replay.svelte';
  import Tables from './Tables.svelte';
  import './theme.css';

  import type { Topic, Verification } from './Verification.ts';

  const { verification }: { readonly verification: Verification } = $props();
  const desk = new Desk(getLab());
  const sheet = $derived(desk.sheet);
  const example = $derived(sheet.scenario);
  let popup = $state<'about' | 'tables' | 'reset' | 'empty'>();
  let help = $state<Topic>('intro');
  let confirmEmpty = $state(false);

  onMount(() => desk.open(page.url.searchParams.get('example')));

  const choose = (key: string) => {
    if (desk.busy) return;
    const url = new URL(page.url.href);
    url.searchParams.set('example', key);
    replaceState(url, page.state);
    desk.open(key);
  };

  const reset = (empty: boolean) => {
    if ((sheet.sandbox && desk.edited) || !sheet.pristine) {
      confirmEmpty = empty;
      popup = empty ? 'empty' : 'reset';
    } else {
      void desk.reset(empty);
    }
  };

  const explain = (topic: Topic = 'intro') => {
    help = topic;
    popup = 'about';
  };

  const showTables = () => {
    popup = 'tables';
  };

  const show = (dialog: HTMLDialogElement) => {
    dialog.showModal();

    return () => dialog.close();
  };
</script>

<div class="studio">
  <header class="mast">
    <div class="brand">
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M2 16q14-21 28 0-14 21-28 0Z"
          stroke="currentColor"
          stroke-width="2.3"
          stroke-linejoin="round"
        />
        <path
          d="M10 15v2m4-6v10m4-12v14m4-10v6"
          stroke="currentColor"
          stroke-width="2.35"
          stroke-linecap="round"
        />
      </svg>
      <span>Watch your query</span><small>Postgres 19.0</small>
    </div>
    <nav aria-label="Choose an experiment">
      {#each options as option (option.key)}
        <button
          class={['nav-tab', option.key === example.key && 'selected']}
          aria-pressed={option.key === example.key}
          disabled={desk.busy}
          onclick={() => choose(option.key)}
        >
          {#if option.key === 'sql'}
            <Icon
              name="code"
              size={16}
            />
          {/if}
          {option.name}
        </button>
      {/each}
    </nav>
    <button
      class="how quiet"
      onclick={() => explain()}
    >
      <Icon
        name="info"
        size={16}
      />How it works
    </button>
  </header>
  <div class="stage">
    <div class="subject">
      <div class="pick">
        <select
          aria-label="Choose an experiment"
          disabled={desk.busy}
          value={example.key}
          onchange={(e) => choose(e.currentTarget.value)}
        >
          {#each options as option (option.key)}
            <option value={option.key}>{option.name}</option>
          {/each}
        </select>
        <Icon
          name="down"
          size={16}
        />
      </div>
      <h1>{sheet.sandbox ? 'Run your own SQL in this tab.' : example.question}</h1>
      <div class="db-actions">
        {#if sheet.sandbox}
          <button
            class="quiet"
            disabled={desk.busy}
            onclick={() => reset(!desk.empty)}
          >
            {desk.empty ? 'Load sample shop' : 'Start empty'}
          </button>
        {/if}
        <button
          class="quiet database"
          onclick={showTables}
        >
          <Icon
            name="db"
            size={16}
          />
          {#if !sheet.sandbox}<span>Sample shop</span><i>·</i>{/if}
          {sheet.sandbox ? desk.tables.length : 2}
          {sheet.sandbox && desk.tables.length === 1 ? 'table' : 'tables'}
          <Icon
            name="right"
            size={15}
          />
        </button>
      </div>
    </div>
    <div class="workbench">
      <div class="upper">
        <Editor
          {desk}
          {reset}
          {showTables}
        />
        <Output
          {desk}
          explain={() => explain('time')}
        />
      </div>
      {#if sheet.problem}
        <div
          class="problem"
          role="alert"
        >
          <span>{sheet.problem}</span>
          {#if !sheet.result && !sheet.sandbox}
            <button
              class="quiet"
              onclick={() => desk.load()}
            >
              Retry
            </button>
          {/if}
          <button
            class="square"
            aria-label="Dismiss error"
            onclick={() => (sheet.problem = '')}
          >
            <Icon name="close" />
          </button>
        </div>
      {/if}
      {#if sheet.result && desk.atlas && sheet.result.run.trace.eventCount > 0}
        {#key sheet.result}
          <Replay
            {desk}
            atlas={desk.atlas}
            result={sheet.result}
            name={example.key}
            blocked={popup !== undefined}
            explain={() => explain('graph')}
          />
        {/key}
      {:else}
        <div class="waiting">
          {#if sheet.loading || desk.busy}
            <span class="spinner"></span>
            <p role="status">{desk.busy ? desk.progress : 'Opening the recording…'}</p>
          {:else if sheet.result?.run.reply.error}
            <h2>There’s no recording for this error.</h2>
            <p>Fix the error above and run the SQL again.</p>
          {:else}
            <div class="empty-mark">
              <Icon
                name="code"
                size={30}
              />
            </div>
            <h2>Run a query to follow it through Postgres.</h2>
            <p>
              Write one statement or a whole script. You’ll see the rows and the code behind the
              last statement.
            </p>
            {#if sheet.sandbox}
              <button
                class="secondary"
                onclick={showTables}
              >
                <Icon
                  name="db"
                  size={16}
                />Explore your database
              </button>
            {/if}
          {/if}
        </div>
      {/if}
    </div>
  </div>
  {#if popup}
    <dialog
      class={[
        'overlay',
        popup === 'tables' && 'schema',
        (popup === 'empty' || popup === 'reset') && 'confirm',
      ]}
      aria-labelledby="modal-heading"
      {@attach show}
      onclose={() => (popup = undefined)}
      onclick={(e) => {
        if (e.target === e.currentTarget) popup = undefined;
      }}
    >
      <div class="dialog-body">
        <div class="modal-head">
          <h2 id="modal-heading">
            {popup === 'about'
              ? 'How it works'
              : popup === 'tables'
                ? sheet.sandbox
                  ? 'Your database'
                  : 'The sample shop'
                : confirmEmpty
                  ? 'Start empty?'
                  : sheet.sandbox
                    ? 'Reset your database?'
                    : 'Restore both queries?'}
          </h2>
          <button
            class="square"
            onclick={() => (popup = undefined)}
            aria-label="Close"
          >
            <Icon name="close" />
          </button>
        </div>
        {#if popup === 'about'}
          <About
            topic={help}
            {verification}
          />
        {:else if popup === 'tables'}
          <Tables
            {desk}
            playground={() => {
              choose('sql');
              popup = undefined;
            }}
          />
        {:else}
          <div class="confirm-body">
            <p>
              {sheet.sandbox
                ? 'This replaces both SQL drafts and discards the tables and changes you’ve made in this tab. The four examples are safe.'
                : 'This discards your edits and results for this example. Your database and the other examples stay as they are.'}
            </p>
            <div class="actions">
              <button
                class="quiet"
                onclick={() => (popup = undefined)}
              >
                Cancel
              </button>
              <button
                class="primary"
                onclick={() => {
                  popup = undefined;
                  void desk.reset(confirmEmpty);
                }}
              >
                {confirmEmpty ? 'Start empty' : 'Reset'}
              </button>
            </div>
          </div>
        {/if}
      </div>
    </dialog>
  {/if}
</div>

<style>
  .mast,
  .stage {
    width: min(100%, 1800px);
    margin-inline: auto;
    padding-inline: var(--pad);
  }
  .mast {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    height: 60px;
    border-bottom: 1px solid var(--rule);
    background: var(--bg);
  }
  .brand,
  .nav-tab,
  .db-actions,
  .how,
  .subject,
  .database,
  .modal-head,
  .actions {
    display: flex;
    align-items: center;
  }
  .brand {
    gap: 9px;
    font-weight: 720;
    letter-spacing: -0.65px;
    font-size: 19px;
    white-space: nowrap;
  }
  .brand small {
    border-left: 1px solid var(--rule);
    padding: 3px 0 2px 13px;
    color: var(--soft);
    font-size: 12.5px;
    line-height: 1;
    font-weight: 510;
    letter-spacing: 0;
    margin-left: 4px;
  }
  @media (max-width: 1240px) {
    .brand small {
      display: none;
    }
  }
  .brand svg {
    color: var(--accent);
  }
  nav {
    display: flex;
    align-items: stretch;
    gap: 4px;
    height: 100%;
  }
  .nav-tab {
    position: relative;
    gap: 7px;
    justify-content: center;
    letter-spacing: -0.12px;
    padding: 2px clamp(9px, 1.3vw, 23px) 0;
    color: var(--muted);
    font-size: 14px;
    font-weight: 560;
  }
  .nav-tab:hover {
    color: var(--ink);
    background: var(--surface);
  }
  .nav-tab.selected {
    color: var(--accent);
  }
  .nav-tab.selected::after {
    content: '';
    position: absolute;
    inset: auto 0 -1px;
    height: 2px;
    background: var(--accent);
  }
  .how {
    font-size: 14px;
  }
  .stage {
    display: flex;
    flex-direction: column;
    flex: 1;
    padding-bottom: var(--pad);
    min-height: 0;
  }
  .subject {
    min-height: clamp(66px, 8.5vh, 94px);
    gap: 20px;
    justify-content: space-between;
    padding: 12px 0;
  }
  h1 {
    font-size: clamp(20px, 1.8vw, 28px);
    font-weight: 620;
    letter-spacing: -0.85px;
    line-height: 1.2;
  }
  .db-actions {
    gap: 12px;
    flex-shrink: 0;
  }
  .database {
    font-size: 13px;
    font-weight: 530;
    gap: 7px;
  }
  .database i {
    font-style: normal;
    color: var(--soft);
  }
  .pick {
    display: none;
  }
  .workbench {
    display: flex;
    flex: 1;
    flex-direction: column;
    overflow: clip;
    border: 1px solid var(--rule);
    border-radius: 11px;
    background: var(--surface);
    min-height: 0;
    box-shadow: 0 12px 50px #0001;
  }
  .upper {
    display: grid;
    grid-template-columns: minmax(0, 0.96fr) minmax(0, 1.04fr);
    height: clamp(235px, 29vh, 330px);
    flex: none;
    border-bottom: 1px solid var(--rule);
  }
  .problem {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    background: #401e26;
    color: #ffc2c4;
    font-size: 14px;
    padding: 6px 16px;
  }
  .problem span {
    overflow: auto;
    max-height: 68px;
    flex: 1;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
  .waiting {
    flex: 1;
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 12px;
    padding: 40px 24px;
    text-align: center;
    min-height: 320px;
    background: var(--base);
  }
  .waiting h2,
  .modal-head h2 {
    font-size: 21px;
    letter-spacing: -0.55px;
    font-weight: 620;
    line-height: 1.24;
  }
  .waiting p,
  .confirm-body p {
    color: var(--muted);
    max-width: 48ch;
    line-height: 1.55;
    font-size: 15px;
  }
  .empty-mark {
    color: var(--accent);
    margin-bottom: 3px;
  }
  .waiting button {
    margin-top: 8px;
  }
  .overlay {
    width: min(650px, 100% - 24px);
    max-width: 100%;
    margin: auto;
    border-radius: 13px;
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--rule);
    max-height: min(90dvh, 900px);
    padding: 0;
    overscroll-behavior: contain;
  }
  .overlay::backdrop {
    background: #0009;
    backdrop-filter: blur(4px);
  }
  .schema {
    width: min(665px, 100% - 24px);
  }
  .confirm {
    width: min(410px, 100% - 24px);
  }
  .confirm-body {
    padding: 24px;
  }
  .modal-head {
    justify-content: space-between;
    padding: 14px 18px 14px 24px;
    position: sticky;
    top: 0;
    background: var(--surface);
    z-index: 2;
    border-bottom: 1px solid var(--rule);
  }
  .actions {
    gap: 12px;
    justify-content: flex-end;
    margin-top: 22px;
  }
  @media (min-width: 861px) and (max-height: 829px) {
    .mast {
      height: 52px;
    }
    .subject {
      min-height: 58px;
      padding-block: 10px;
    }
    .upper {
      height: 225px;
    }
    .stage {
      padding-bottom: 14px;
    }
  }
  @media (max-width: 1020px) {
    .mast {
      gap: 4px;
    }
    .nav-tab {
      padding: 0 8px;
      font-size: 13px;
    }
    .brand {
      font-size: 16px;
      gap: 5px;
    }
    .brand svg {
      width: 26px;
    }
    .how {
      font-size: 13px;
    }
    .upper {
      grid-template-columns: minmax(0, 0.88fr) minmax(0, 1.12fr);
    }
  }
  @media (max-width: 860px) {
    .mast {
      height: 52px;
    }
    .brand {
      font-size: 18px;
      gap: 8px;
    }
    nav {
      display: none;
    }
    .subject {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 9px 3px;
      padding: 10px 0 15px;
    }
    .pick {
      position: relative;
      display: flex;
      align-items: center;
      gap: 4px;
      color: var(--accent);
      width: fit-content;
    }
    .pick select {
      appearance: none;
      cursor: pointer;
      background: var(--bg);
      font-size: 14px;
      font-weight: 650;
      min-height: 34px;
      padding-right: 17px;
    }
    .pick :global(svg) {
      pointer-events: none;
      position: absolute;
      right: 0;
    }
    h1 {
      grid-area: 2/1/3/-1;
      font-size: 21px;
      letter-spacing: -0.6px;
    }
    .db-actions {
      gap: 4px;
    }
    .database span,
    .database i {
      display: none;
    }
    .database {
      gap: 4px;
    }
    .upper {
      grid-template-columns: minmax(0, 1fr);
      height: auto;
    }
    .stage {
      padding-bottom: 0;
    }
    .workbench {
      margin-inline: calc(-1 * var(--pad));
      border-radius: 0;
      border-inline: none;
    }
  }
  @media (max-width: 420px) {
    .db-actions button {
      font-size: 12px;
      padding-inline: 3px;
    }
    .db-actions {
      gap: 0;
    }
    .pick select {
      font-size: 13px;
    }
  }
</style>
