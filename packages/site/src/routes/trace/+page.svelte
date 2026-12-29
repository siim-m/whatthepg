<script lang="ts">
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount, untrack } from 'svelte';
  import { getAppState } from '#lib/site/AppState.svelte.ts';
  import Icon from '#lib/site/Icon.svelte';
  import Metadata from '#lib/site/Metadata.svelte';
  import { brand } from '#lib/site/Site.ts';
  import TopBar from '#lib/site/TopBar.svelte';
  import About from '#lib/tracer/About.svelte';
  import { initialCatalog } from '#lib/tracer/Catalog.ts';
  import Editor from '#lib/tracer/Editor.svelte';
  import {
    featuredExperiments,
    moreQuirkPresets,
    options,
    type PresetKey,
    type Side,
  } from '#lib/tracer/Experiments.ts';
  import Output from '#lib/tracer/Output.svelte';
  import Replay from '#lib/tracer/Replay.svelte';
  import * as Shared from '#lib/tracer/SharedLink.ts';
  import Tables from '#lib/tracer/Tables.svelte';
  import type { Topic } from '#lib/tracer/Verification.ts';

  const { data } = $props();
  const session = getAppState();
  const tracer = session.tracer;

  const featured = featuredExperiments;
  const moreQuirks = moreQuirkPresets;

  const validPreset = (raw: string | null): PresetKey | undefined =>
    options.find((item) => item.key === raw)?.key;

  let ready = $state(false);
  let lastCompare = $state<PresetKey>('limit');
  let fromStory = $state<{ readonly slug: string; readonly title: string }>();
  let mobileTab = $state<'sql' | 'trace'>('sql');
  let popup = $state<'about' | 'reset' | 'empty'>();
  let tablesOpen = $state(false);
  let narrow = $state(false);
  let help = $state<Topic>('graph');

  const workspace = $derived(tracer.workspace);
  const single = $derived(workspace.sandbox);
  const active = $derived(workspace.result);
  const a = $derived(workspace.results[0]);
  const b = $derived(workspace.results[1]);

  const isCustomCompare = $derived(
    !single && (!workspace.pristine || workspace.scenario.key === 'compare')
  );

  const tableCount = $derived(single ? tracer.tables.length : initialCatalog.length);
  const activeDialog = $derived(popup ?? (narrow && tablesOpen ? 'tables' : undefined));

  const canRun = $derived(
    single ? workspace.sql.trim().length > 0 : workspace.text.every((sql) => sql.trim().length > 0)
  );

  const showOutput = $derived(single || !!a || !!b || workspace.loading);

  const runSql = () => {
    if (tracer.busy || !canRun) return;
    void tracer.execute(!single);
  };

  $effect(() => {
    if (tracer.target && typeof window !== 'undefined' && window.innerWidth <= 860) {
      mobileTab = 'trace';
    }
  });

  const syncUrl = (key: PresetKey, isSingle = false) => {
    const url = new URL(page.url.href);
    url.hash = '';
    url.searchParams.delete('at');
    url.searchParams.delete('side');
    url.searchParams.delete('empty');

    if (isSingle) {
      url.searchParams.set('mode', 'single');
      url.searchParams.delete('preset');
    } else {
      url.searchParams.delete('mode');
      url.searchParams.set('preset', key);
    }

    replaceState(url, page.state);
  };

  const selectPreset = (key: PresetKey) => {
    if (tracer.busy) return;
    fromStory = undefined;

    if (key !== 'sql') {
      lastCompare = key;
      tracer.loadExample(key);
    } else {
      tracer.open(key);
    }

    syncUrl(key, key === 'sql');
  };

  const setMode = (mode: 'compare' | 'single') => {
    if (tracer.busy) return;

    if (mode === 'single') {
      tracer.open('sql');
      tracer.workspace.view = 'rows';
      mobileTab = 'sql';
      syncUrl('sql', true);
    } else {
      tracer.open(lastCompare);
      syncUrl(lastCompare, false);
    }
  };

  const createOwnTables = () => {
    if (tracer.busy) return;

    if (narrow) tablesOpen = false;
    setMode('single');

    if (!tracer.empty && !tracer.edited && tracer.workspace.pristine) {
      void tracer.reset(true);
    }
  };

  const requestReset = (empty: boolean) => {
    if (single && (tracer.edited || !workspace.pristine)) {
      popup = empty ? 'empty' : 'reset';

      return;
    }

    void tracer.reset(empty);
  };

  const confirmReset = (empty: boolean) => {
    popup = undefined;
    void tracer.reset(empty);
  };

  const explain = (topic: Topic = 'graph') => {
    help = topic;
    popup = 'about';
  };

  const closeDialog = () => {
    if (popup) popup = undefined;
    else tablesOpen = false;
  };

  const showDialog = (dialog: HTMLDialogElement) => {
    const onClose = () => closeDialog();
    dialog.addEventListener('close', onClose);
    dialog.showModal();

    return () => {
      dialog.removeEventListener('close', onClose);

      if (dialog.open) dialog.close();
    };
  };

  onMount(() => {
    ready = true;
    const media = window.matchMedia('(max-width: 1020px)');
    narrow = media.matches;

    const onMedia = (event: MediaQueryListEvent) => {
      narrow = event.matches;
    };

    media.addEventListener('change', onMedia);

    const init = () => {
      const handoff = untrack(() => session.takeHandoff());

      if (handoff) {
        fromStory = handoff.fromStory;

        if (handoff.preset !== 'sql') lastCompare = handoff.preset;

        if (window.innerWidth <= 860 && handoff.at) mobileTab = 'trace';

        void tracer.openAt(handoff.preset, {
          side: handoff.side,
          at: handoff.at,
          sql: handoff.sql,
        });

        return;
      }

      const params = page.url.searchParams;
      const shared = Shared.fromHash(window.location.hash);

      if (shared && shared !== 'Damaged') {
        lastCompare = 'compare';
        void tracer.openAt('compare', { sql: [shared.a, shared.b] });

        return;
      }

      const modeParam = params.get('mode');

      if (modeParam === 'single' || modeParam === 'scratch') {
        tracer.open('sql');
        tracer.workspace.view = 'rows';

        if (params.get('empty') === '1' && !tracer.empty && !tracer.edited) {
          void tracer.reset(true);
        }

        return;
      }

      const requested = validPreset(params.get('preset')) ?? lastCompare;
      const sideParam = params.get('side');
      let side: Side | undefined;

      if (sideParam === '0') side = 0;
      else if (sideParam === '1') side = 1;
      const at = params.get('at') ?? undefined;

      if (requested !== 'sql') lastCompare = requested;

      if (window.innerWidth <= 860 && at) mobileTab = 'trace';

      void tracer.openAt(requested, { side, at });
    };

    init();

    return () => {
      media.removeEventListener('change', onMedia);
    };
  });
</script>

<Metadata
  address={data.address}
  path="trace"
  title={'Postgres SQL Tracer · ' + brand}
  description="Run and compare real SQL queries in PostgreSQL 19 compiled to WebAssembly. Inspect query plans, diverging C branches, and step through the executed source code."
/>

<div
  class="studio site-page tracer-app"
  data-ready={ready ? '' : undefined}
>
  <TopBar current="trace" />

  <div class="controls-bar">
    <div class="controls-inner">
      {#if fromStory}
        <a
          class="back-story"
          href={fromStory.slug}
          title={'Back to ' + fromStory.title}
        >
          <Icon
            name="left"
            size={14}
          /><span>Back to story</span>
        </a>
      {/if}

      <div
        class="mode-switch"
        role="group"
        aria-label="Tracer mode"
      >
        <button
          class={!single ? 'active' : ''}
          aria-pressed={!single}
          disabled={tracer.busy}
          onclick={() => setMode('compare')}
        >
          Compare
        </button>
        <button
          class={single ? 'active' : ''}
          aria-pressed={single}
          disabled={tracer.busy}
          onclick={() => setMode('single')}
        >
          Single query
        </button>
      </div>

      {#if !single}
        <label class="preset-picker">
          <span class="sr-only">Load a SQL example</span>
          <select
            aria-label="Load a SQL example"
            disabled={tracer.busy}
            value={isCustomCompare ? '__custom' : workspace.scenario.key}
            onchange={(e) => {
              const next = validPreset(e.currentTarget.value);

              if (next) selectPreset(next);
            }}
          >
            {#if isCustomCompare}
              <option
                value="__custom"
                hidden
                disabled
              >
                Custom SQL
              </option>
            {/if}
            <optgroup label="Featured stories">
              {#each featured as item (item.key)}
                <option value={item.key}>{item.name}</option>
              {/each}
            </optgroup>
            <optgroup label="More Postgres quirks">
              {#each moreQuirks as item (item.key)}
                <option value={item.key}>{item.name}</option>
              {/each}
            </optgroup>
          </select>
          <Icon
            name="down"
            size={14}
          />
        </label>
      {/if}

      <button
        class={[tracer.busy ? 'secondary stop-btn' : 'primary', 'run-btn']}
        disabled={!tracer.busy && !canRun}
        title={
          tracer.busy
            ? 'Stop running query'
            : (single ? 'Run SQL' : 'Run both queries') + ' (Ctrl or ⌘ + Enter)'
        }
        aria-label={tracer.busy ? 'Stop' : single ? 'Run SQL' : 'Run both'}
        onclick={() => (tracer.busy ? tracer.stop() : runSql())}
      >
        {#if tracer.busy}
          <span class="spinner stop-spin"></span>
          {#if tracer.downloading}
            {tracer.downloadPercent ? tracer.downloadPercent + '%' : 'Loading'}
          {:else}
            Stop
          {/if}
        {:else}
          <Icon
            name="play"
            size={13}
          />{single ? 'Run SQL' : 'Run both'}
        {/if}
      </button>

      <span class="spacer"></span>

      {#if !single && workspace.scenario.key !== 'compare' && !workspace.pristine}
        <button
          class="quiet tool-btn"
          disabled={tracer.busy}
          title="Restore the original queries"
          onclick={() => requestReset(tracer.empty)}
        >
          <Icon
            name="run"
            size={14}
          />Reset SQL
        </button>
      {:else if single}
        <div class="single-tools">
          <button
            class="quiet tool-btn"
            disabled={tracer.busy}
            onclick={() => requestReset(!tracer.empty)}
          >
            {tracer.empty ? 'Load sample tables' : 'Start empty'}
          </button>
          {#if tracer.edited || !workspace.pristine}
            <button
              class="quiet tool-btn"
              disabled={tracer.busy}
              onclick={() => requestReset(tracer.empty)}
            >
              <Icon
                name="run"
                size={14}
              />Reset
            </button>
          {/if}
        </div>
      {/if}

      <button
        class={['quiet tool-btn', tablesOpen && 'active']}
        aria-expanded={tablesOpen}
        onclick={() => (tablesOpen = !tablesOpen)}
      >
        <Icon
          name="db"
          size={15}
        /><span>{tableCount} {tableCount === 1 ? 'table' : 'tables'}</span>
      </button>
    </div>
  </div>

  <div
    class="mobile-tabs"
    role="tablist"
    aria-label="Tracer sections"
  >
    <button
      role="tab"
      class={['tab', mobileTab === 'sql' && 'active']}
      aria-selected={mobileTab === 'sql'}
      onclick={() => (mobileTab = 'sql')}
    >
      SQL &amp; Results
    </button>
    <button
      role="tab"
      class={['tab', mobileTab === 'trace' && 'active']}
      aria-selected={mobileTab === 'trace'}
      onclick={() => (mobileTab = 'trace')}
    >
      C Trace
    </button>
  </div>

  <div class="tracer-shell">
    <main class="workspace">
      <section
        class={['query-card', single && 'is-single', mobileTab !== 'sql' && 'mobile-hidden']}
      >
        <Editor
          {tracer}
          {single}
        />
        {#if showOutput}
          <Output
            {tracer}
            explain={() => explain('time')}
          />
        {/if}
      </section>

      <section
        class={[
          'trace-pane',
          !active && !workspace.loading && 'is-empty',
          mobileTab !== 'trace' && (single || showOutput) && 'mobile-hidden',
        ]}
        aria-label="Postgres C execution trace"
      >
        {#if active && tracer.atlas && active.run.trace.eventCount > 0}
          {#key active}
            <Replay
              {tracer}
              atlas={tracer.atlas}
              result={active}
              name={workspace.scenario.key}
              explain={() => explain('graph')}
            />
          {/key}
        {:else if workspace.loading}
          <div
            class="trace-empty"
            role="status"
          >
            <span class="spinner"></span>Loading recorded trace…
          </div>
        {:else}
          <div class="trace-empty">
            {#if !single}
              <h2>{workspace.scenario.name}</h2>
            {/if}
            <p>
              {single ? 'Run SQL above to record a C trace.' : workspace.scenario.question}
            </p>
            {#if !single}
              <p class="empty-hint">
                Click <strong>Run both</strong> above to compare plans and record C traces.
              </p>
            {/if}
          </div>
        {/if}
      </section>
    </main>

    {#if tablesOpen && !narrow}
      <aside
        class="tables-rail"
        aria-label="Database tables"
      >
        <div class="rail-head">
          <h2>Database tables</h2>
          <button
            class="square"
            aria-label="Close tables sidebar"
            onclick={() => (tablesOpen = false)}
          >
            <Icon name="close" />
          </button>
        </div>
        <div class="rail-body">
          <Tables
            {tracer}
            playground={createOwnTables}
          />
        </div>
      </aside>
    {/if}
  </div>

  {#if activeDialog}
    <dialog
      class={['modal', (activeDialog === 'reset' || activeDialog === 'empty') && 'narrow']}
      {@attach showDialog}
      onclick={(e) => {
        if (e.target === e.currentTarget) closeDialog();
      }}
    >
      <div class="modal-head">
        <h2>
          {#if activeDialog === 'tables'}
            Database tables
          {:else if activeDialog === 'empty'}
            Start with an empty database?
          {:else if activeDialog === 'reset'}
            Reset sample tables?
          {:else if help === 'time'}
            Measuring query time
          {:else}
            Reading a recording
          {/if}
        </h2>
        <button
          class="square"
          aria-label="Close"
          onclick={closeDialog}
        >
          <Icon name="close" />
        </button>
      </div>
      <div class="modal-scroll">
        {#if activeDialog === 'tables'}
          <Tables
            {tracer}
            playground={createOwnTables}
          />
        {:else if activeDialog === 'empty' || activeDialog === 'reset'}
          <div class="modal-body">
            <p>Clears your tables and SQL draft in Single query mode.</p>
            <div class="modal-actions">
              <button
                class="quiet"
                onclick={closeDialog}
              >
                Cancel
              </button>
              <button
                class="primary"
                onclick={() => confirmReset(activeDialog === 'empty')}
              >
                {activeDialog === 'empty' ? 'Start empty' : 'Reset'}
              </button>
            </div>
          </div>
        {:else}
          <About topic={help} />
        {/if}
      </div>
    </dialog>
  {/if}
</div>

<style>
  .tracer-app {
    min-height: 100dvh;
    height: auto;
    overflow: visible;
  }
  .controls-bar {
    background: var(--base);
    border-bottom: 1px solid var(--rule);
    flex: none;
  }
  .controls-inner {
    width: min(100%, 1440px);
    margin: 0 auto;
    padding: 8px var(--outer, clamp(18px, 4vw, 64px));
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .back-story {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 34px;
    padding: 0 11px 0 8px;
    border-radius: 7px;
    font-size: 13px;
    font-weight: 560;
    line-height: 1;
    color: var(--accent);
    text-decoration: none;
    border: 1px solid #7ae4be38;
    background: #7ae4be0f;
    box-sizing: border-box;
  }
  .back-story:hover {
    background: #7ae4be1d;
  }
  .mode-switch {
    display: inline-flex;
    align-items: center;
    height: 34px;
    padding: 2px;
    border-radius: 7px;
    background: var(--surface);
    border: 1px solid var(--rule);
    box-sizing: border-box;
  }
  .mode-switch button {
    height: 28px;
    min-height: 28px;
    padding: 0 11px;
    border-radius: 5px;
    font-size: 13px;
    font-weight: 560;
    line-height: 1;
    color: var(--muted);
  }
  .mode-switch button.active {
    background: var(--raised);
    color: var(--ink);
  }
  .preset-picker {
    position: relative;
    display: inline-flex;
    align-items: center;
    height: 34px;
  }
  .preset-picker select {
    appearance: none;
    height: 34px;
    padding: 0 30px 0 12px;
    border-radius: 7px;
    border: 1px solid var(--rule);
    background: var(--surface);
    color: var(--ink);
    font-size: 13px;
    font-weight: 560;
    line-height: 1;
    box-sizing: border-box;
  }
  .preset-picker select:hover {
    border-color: var(--soft);
  }
  .preset-picker :global(svg) {
    position: absolute;
    right: 9px;
    color: var(--muted);
    pointer-events: none;
  }
  .preset-picker option,
  .preset-picker optgroup {
    background: var(--panel);
    color: var(--ink);
  }
  .single-tools {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .tool-btn {
    height: 34px;
    min-height: 34px;
    font-size: 13px;
    line-height: 1;
    padding: 0 10px;
  }
  .tool-btn.active {
    background: var(--raised);
    color: var(--ink);
  }
  .run-btn {
    width: 112px;
    height: 34px;
    min-height: 34px;
    padding: 0 12px;
    font-size: 13.5px;
    line-height: 1;
    box-sizing: border-box;
  }
  .stop-btn {
    color: var(--danger);
    border-color: #ffaea748;
  }
  .stop-btn:enabled:hover {
    border-color: var(--danger);
  }
  .spinner.stop-spin {
    width: 13px;
    height: 13px;
    border-color: #ffaea736;
    border-right-color: var(--danger);
  }
  .mobile-tabs {
    display: none;
  }
  .tracer-shell {
    width: min(100%, 1440px);
    margin: 0 auto;
    padding: 12px var(--outer, clamp(18px, 4vw, 64px)) 32px;
    display: flex;
    align-items: flex-start;
    gap: 12px;
    flex: 1;
    min-height: 0;
  }
  .workspace {
    display: flex;
    flex-direction: column;
    gap: 12px;
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
  .tables-rail {
    width: 316px;
    flex: none;
    position: sticky;
    top: 12px;
    max-height: calc(100dvh - 24px);
    display: flex;
    flex-direction: column;
    background: var(--surface);
    border: 1px solid var(--stroke);
    border-radius: 12px;
    overflow: hidden;
  }
  .rail-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 8px 8px 14px;
    border-bottom: 1px solid var(--rule);
    flex: none;
  }
  .rail-head h2 {
    font-size: 14.5px;
    font-weight: 630;
    color: var(--ink);
  }
  .rail-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .query-card {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--stroke);
    border-radius: 12px;
    overflow: hidden;
    background: var(--base);
  }
  .query-card :global(.output) {
    border-top: 1px solid var(--rule);
  }
  .query-card.is-single {
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  }
  .query-card.is-single :global(.output) {
    border-top: none;
    border-left: 1px solid var(--rule);
  }
  .trace-pane {
    display: flex;
    flex-direction: column;
    min-height: 540px;
    height: clamp(560px, 72vh, 760px);
    background: var(--surface);
    border: 1px solid var(--stroke);
    border-radius: 12px;
    overflow: hidden;
  }
  .trace-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 8px;
    padding: 40px 24px;
    flex: 1;
    color: var(--muted);
  }
  .trace-empty h2 {
    font-size: 19px;
    font-weight: 630;
    color: var(--ink);
  }
  .trace-empty p {
    max-width: 52ch;
    font-size: 15px;
    line-height: 1.5;
  }
  .empty-hint {
    font-size: 13.5px;
    color: var(--soft);
  }
  .empty-hint strong {
    color: var(--ink);
  }

  .modal {
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--rule);
    border-radius: 12px;
    width: min(680px, 100% - 24px);
    max-height: min(85dvh, 860px);
    margin: auto;
    padding: 0;
    overflow: hidden;
  }
  .modal[open] {
    display: flex;
    flex-direction: column;
  }
  .modal.narrow {
    width: min(420px, 100% - 24px);
  }
  .modal::backdrop {
    background: #040608bc;
  }
  .modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 13px 18px 13px 22px;
    border-bottom: 1px solid var(--rule);
    flex: none;
  }
  .modal-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .modal-head h2 {
    font-size: 18px;
    font-weight: 630;
  }
  .modal-body {
    padding: 20px 22px;
    color: var(--muted);
    font-size: 15px;
    line-height: 1.5;
  }
  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 20px;
  }

  @media (max-width: 860px), (hover: none) and (pointer: coarse) {
    .preset-picker select {
      font-size: 1rem;
    }
  }
  @media (max-width: 860px) {
    .controls-inner {
      padding: 8px 12px;
      gap: 7px;
    }
    .preset-picker {
      flex: 1 1 150px;
    }
    .preset-picker select {
      width: 100%;
    }
    .mobile-tabs {
      display: flex;
      position: sticky;
      top: 0;
      z-index: 6;
      background: var(--surface);
      border-bottom: 1px solid var(--rule);
      padding-inline: 8px;
      min-height: 44px;
    }
    .mobile-tabs .tab {
      flex: 1;
      font-size: 13.5px;
    }
    .tracer-shell {
      padding: 12px;
    }
    .workspace {
      gap: 12px;
    }
    .query-card.is-single {
      display: flex;
      flex-direction: column;
    }
    .query-card.is-single :global(.output) {
      border-left: none;
      border-top: 1px solid var(--rule);
    }
    .trace-pane {
      height: auto;
      min-height: 60dvh;
    }
    .trace-pane.is-empty {
      min-height: 200px;
    }
    .mobile-hidden {
      display: none !important;
    }
  }
</style>
