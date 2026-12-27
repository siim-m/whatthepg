<script lang="ts">
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount, untrack } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import About from '#lib/debugger/About.svelte';
  import Editor from '#lib/debugger/Editor.svelte';
  import {
    compareBlank,
    featuredExperiments,
    moreQuirkPresets,
    options,
    type PresetKey,
    type Side,
  } from '#lib/debugger/Experiments.ts';
  import Output from '#lib/debugger/Output.svelte';
  import Replay from '#lib/debugger/Replay.svelte';
  import Tables from '#lib/debugger/Tables.svelte';
  import type { Topic } from '#lib/debugger/Verification.ts';
  import Metadata from '#lib/guide/Metadata.svelte';
  import { getSession } from '#lib/guide/Session.svelte.ts';
  import { brand } from '#lib/guide/Site.ts';
  import TopBar from '#lib/guide/TopBar.svelte';
  import * as Shared from '#lib/playground/Shared.ts';

  const { data } = $props();
  const session = getSession();
  const desk = session.desk;

  const featured = featuredExperiments;
  const moreQuirks = moreQuirkPresets;

  const validPreset = (raw: string | null): PresetKey | undefined =>
    options.find((item) => item.key === raw)?.key;

  let ready = $state(false);
  let lastCompare = $state<PresetKey>('limit');
  let fromStory = $state<{ readonly slug: string; readonly title: string }>();
  let mobileTab = $state<'sql' | 'trace'>('sql');
  let popup = $state<'about' | 'tables' | 'reset' | 'empty'>();
  let help = $state<Topic>('graph');
  let copied = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  const sheet = $derived(desk.sheet);
  const single = $derived(sheet.sandbox);
  const active = $derived(sheet.result);
  const a = $derived(sheet.results[0]);
  const b = $derived(sheet.results[1]);

  const canRun = $derived(
    single ? sheet.sql.trim().length > 0 : sheet.text.every((sql) => sql.trim().length > 0)
  );

  const showOutput = $derived(single || !!a || !!b || sheet.loading);

  const runSql = () => {
    if (desk.busy || !canRun) return;
    void desk.execute(!single);
  };

  $effect(() => {
    if (desk.target && typeof window !== 'undefined' && window.innerWidth <= 860) {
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
    if (desk.busy) return;
    fromStory = undefined;

    if (key !== 'sql') lastCompare = key;
    desk.open(key);
    syncUrl(key, key === 'sql');
  };

  const setMode = (mode: 'compare' | 'single') => {
    if (desk.busy) return;

    if (mode === 'single') {
      desk.open('sql');
      desk.sheet.view = 'rows';
      mobileTab = 'sql';
      syncUrl('sql', true);
    } else {
      desk.open(lastCompare);
      syncUrl(lastCompare, false);
    }
  };

  const requestReset = (empty: boolean) => {
    if (single && (desk.edited || !sheet.pristine)) {
      popup = empty ? 'empty' : 'reset';

      return;
    }

    void desk.reset(empty);
  };

  const confirmReset = (empty: boolean) => {
    popup = undefined;
    void desk.reset(empty);
  };

  const explain = (topic: Topic = 'graph') => {
    help = topic;
    popup = 'about';
  };

  const copyLink = async () => {
    const url = new URL(page.url.href);
    url.search = '';
    url.hash = '';

    if (single) {
      url.searchParams.set('mode', 'single');
    } else if (sheet.pristine && sheet.scenario.key !== 'compare') {
      url.searchParams.set('preset', sheet.scenario.key);
    } else {
      url.hash = Shared.toHash({ a: sheet.text[0], b: sheet.text[1] });
    }

    try {
      await navigator.clipboard.writeText(url.href);
      copied = true;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => (copied = false), 1800);
    } catch {
      replaceState(url, page.state);
    }
  };

  const showDialog = (dialog: HTMLDialogElement) => {
    dialog.showModal();

    return () => dialog.close();
  };

  onMount(() => {
    ready = true;
    const handoff = untrack(() => session.takeHandoff());

    if (handoff) {
      fromStory = handoff.fromStory;

      if (handoff.preset !== 'sql') lastCompare = handoff.preset;

      if (window.innerWidth <= 860 && handoff.at) mobileTab = 'trace';

      void desk.openAt(handoff.preset, {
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
      void desk.openAt('compare', { sql: [shared.a, shared.b] });

      return;
    }

    const modeParam = params.get('mode');

    if (modeParam === 'single' || modeParam === 'scratch') {
      desk.open('sql');
      desk.sheet.view = 'rows';

      if (params.get('empty') === '1' && !desk.empty && !desk.edited) {
        void desk.reset(true);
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

    void desk.openAt(requested, { side, at });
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
          disabled={desk.busy}
          onclick={() => setMode('compare')}
        >
          Compare
        </button>
        <button
          class={single ? 'active' : ''}
          aria-pressed={single}
          disabled={desk.busy}
          onclick={() => setMode('single')}
        >
          Single query
        </button>
      </div>

      {#if !single}
        <label class="preset-picker">
          <span class="sr-only">Choose a preset</span>
          <select
            aria-label="Choose a SQL preset"
            disabled={desk.busy}
            value={sheet.scenario.key}
            onchange={(e) => {
              const next = validPreset(e.currentTarget.value);

              if (next) selectPreset(next);
            }}
          >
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
            <optgroup label="Custom">
              <option value={compareBlank.key}>{compareBlank.name}</option>
            </optgroup>
          </select>
          <Icon
            name="down"
            size={14}
          />
        </label>
      {/if}

      <button
        class={[desk.busy ? 'secondary stop-btn' : 'primary', 'run-btn']}
        disabled={!desk.busy && !canRun}
        title={
          desk.busy
            ? 'Stop running query'
            : (single ? 'Run SQL' : 'Run both queries') + ' (Ctrl or ⌘ + Enter)'
        }
        aria-label={desk.busy ? 'Stop' : single ? 'Run SQL' : 'Run both'}
        onclick={() => (desk.busy ? desk.stop() : runSql())}
      >
        {#if desk.busy}
          <span class="spinner stop-spin"></span>
          {#if desk.downloading}
            {desk.downloadPercent ? desk.downloadPercent + '%' : 'Loading'}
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

      {#if !single && !sheet.pristine}
        <button
          class="quiet tool-btn"
          disabled={desk.busy}
          title="Restore the original queries"
          onclick={() => requestReset(desk.empty)}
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
            disabled={desk.busy}
            onclick={() => requestReset(!desk.empty)}
          >
            {desk.empty ? 'Load sample tables' : 'Start empty'}
          </button>
          {#if desk.edited || !sheet.pristine}
            <button
              class="quiet tool-btn"
              disabled={desk.busy}
              onclick={() => requestReset(desk.empty)}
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
        class="quiet tool-btn"
        onclick={() => (popup = 'tables')}
      >
        <Icon
          name="db"
          size={15}
        /><span>{desk.tables.length} {desk.tables.length === 1 ? 'table' : 'tables'}</span>
      </button>

      {#if !single}
        <button
          class="quiet tool-btn"
          onclick={copyLink}
        >
          {copied ? 'Link copied' : 'Copy link'}
        </button>
      {/if}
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

  <main class="workspace">
    <section class={['query-card', single && 'is-single', mobileTab !== 'sql' && 'mobile-hidden']}>
      <Editor
        {desk}
        {single}
      />
      {#if showOutput}
        <Output
          {desk}
          explain={() => explain('time')}
        />
      {/if}
    </section>

    <section
      class={[
        'trace-pane',
        !active && !sheet.loading && 'is-empty',
        mobileTab !== 'trace' && (single || showOutput) && 'mobile-hidden',
      ]}
      aria-label="Postgres C execution trace"
    >
      {#if active && desk.atlas && active.run.trace.eventCount > 0}
        {#key active}
          <Replay
            {desk}
            atlas={desk.atlas}
            result={active}
            name={sheet.scenario.key}
            explain={() => explain('graph')}
          />
        {/key}
      {:else if sheet.loading}
        <div
          class="trace-empty"
          role="status"
        >
          <span class="spinner"></span>Loading recorded trace…
        </div>
      {:else}
        <div class="trace-empty">
          {#if !single}
            <h2>{sheet.scenario.name}</h2>
          {/if}
          <p>
            {single ? 'Run SQL above to record a C trace.' : sheet.scenario.question}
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

  {#if popup}
    <dialog
      class={['modal', (popup === 'reset' || popup === 'empty') && 'narrow']}
      {@attach showDialog}
      onclose={() => (popup = undefined)}
      onclick={(e) => {
        if (e.target === e.currentTarget) popup = undefined;
      }}
    >
      <div class="modal-head">
        <h2>
          {#if popup === 'tables'}
            Database tables
          {:else if popup === 'empty'}
            Start with an empty database?
          {:else if popup === 'reset'}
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
          onclick={() => (popup = undefined)}
        >
          <Icon name="close" />
        </button>
      </div>
      {#if popup === 'tables'}
        <Tables
          {desk}
          playground={() => {
            popup = undefined;
            setMode('single');
          }}
        />
      {:else if popup === 'empty' || popup === 'reset'}
        <div class="modal-body">
          <p>Clears your tables and SQL draft in Single query mode.</p>
          <div class="modal-actions">
            <button
              class="quiet"
              onclick={() => (popup = undefined)}
            >
              Cancel
            </button>
            <button
              class="primary"
              onclick={() => confirmReset(popup === 'empty')}
            >
              {popup === 'empty' ? 'Start empty' : 'Reset'}
            </button>
          </div>
        </div>
      {:else}
        <About topic={help} />
      {/if}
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
  .workspace {
    width: min(100%, 1440px);
    margin: 0 auto;
    padding: 12px var(--outer, clamp(18px, 4vw, 64px)) 32px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    flex: 1;
    min-height: 0;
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
    .workspace {
      padding: 12px;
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
