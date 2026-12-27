<script lang="ts">
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount, untrack } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import About from '#lib/debugger/About.svelte';
  import Differences from '#lib/debugger/Differences.svelte';
  import Editor from '#lib/debugger/Editor.svelte';
  import {
    compareBlank,
    experiments,
    extraPresets,
    featuredExperiments,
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
  const moreQuirks = [experiments[0], ...extraPresets];

  const validPreset = (raw: string | null): PresetKey | undefined =>
    options.find((item) => item.key === raw)?.key;

  let ready = $state(false);
  let lastCompare = $state<PresetKey>('sixth');
  let fromStory = $state<{ readonly slug: string; readonly title: string }>();
  let mobileTab = $state<'sql' | 'splits' | 'trace'>('sql');
  let popup = $state<'about' | 'tables' | 'reset' | 'empty'>();
  let help = $state<Topic>('graph');
  let copied = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  const sheet = $derived(desk.sheet);
  const active = $derived(sheet.result);
  const a = $derived(sheet.results[0]);
  const b = $derived(sheet.results[1]);

  const hasSplits = $derived(
    !sheet.sandbox &&
      !!a &&
      !!b &&
      !a.run.reply.error &&
      !b.run.reply.error &&
      !!a.run.trace.eventCount &&
      !!b.run.trace.eventCount
  );

  $effect(() => {
    if (desk.target && typeof window !== 'undefined' && window.innerWidth <= 860) {
      mobileTab = 'trace';
    }
  });

  const syncUrl = (key: PresetKey, scratch = false) => {
    const url = new URL(page.url.href);
    url.hash = '';
    url.searchParams.delete('at');
    url.searchParams.delete('side');
    url.searchParams.delete('empty');

    if (scratch) {
      url.searchParams.set('mode', 'scratch');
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

  const setMode = (mode: 'compare' | 'scratch') => {
    if (desk.busy) return;

    if (mode === 'scratch') {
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
    if (sheet.sandbox && (desk.edited || !sheet.pristine)) {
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

    if (sheet.sandbox) {
      url.searchParams.set('mode', 'scratch');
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
        results: handoff.results,
        sql: handoff.sql,
        atlas: handoff.atlas,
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

    if (params.get('mode') === 'scratch') {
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
  class="studio tracer-app"
  data-ready={ready ? '' : undefined}
>
  <TopBar current="trace" />

  <div class="controls-bar">
    {#if fromStory}
      <a
        class="back-story"
        href={fromStory.slug}
      >
        <Icon
          name="left"
          size={15}
        /><span>{fromStory.title}</span>
      </a>
    {/if}

    <div
      class="mode-switch"
      role="group"
      aria-label="Tracer mode"
    >
      <button
        class={!sheet.sandbox ? 'active' : ''}
        aria-pressed={!sheet.sandbox}
        disabled={desk.busy}
        onclick={() => setMode('compare')}
      >
        Compare A vs B
      </button>
      <button
        class={sheet.sandbox ? 'active' : ''}
        aria-pressed={sheet.sandbox}
        disabled={desk.busy}
        onclick={() => setMode('scratch')}
      >
        Scratchpad
      </button>
    </div>

    {#if !sheet.sandbox}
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
          size={15}
        />
      </label>
    {:else}
      <div class="scratch-tools">
        <button
          class="quiet"
          disabled={desk.busy}
          onclick={() => requestReset(!desk.empty)}
        >
          {desk.empty ? 'Load sample shop' : 'Start empty'}
        </button>
        <button
          class="quiet"
          disabled={desk.busy}
          onclick={() => requestReset(desk.empty)}
        >
          <Icon
            name="run"
            size={14}
          />Reset
        </button>
      </div>
    {/if}

    <span class="spacer"></span>

    {#if !sheet.sandbox}
      <button
        class="quiet tool-btn"
        onclick={() => (popup = 'tables')}
      >
        <Icon
          name="db"
          size={15}
        /><span>{desk.tables.length} {desk.tables.length === 1 ? 'table' : 'tables'}</span>
      </button>

      <button
        class="quiet tool-btn"
        onclick={copyLink}
      >
        {copied ? 'Link copied' : 'Copy link'}
      </button>
    {/if}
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
      SQL & Results
    </button>
    {#if !sheet.sandbox}
      <button
        role="tab"
        class={['tab', mobileTab === 'splits' && 'active']}
        aria-selected={mobileTab === 'splits'}
        onclick={() => (mobileTab = 'splits')}
      >
        Splits
      </button>
    {/if}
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
    <div class={['top-pane', mobileTab !== 'sql' && 'mobile-hidden']}>
      <Editor
        {desk}
        reset={requestReset}
        showTables={() => (popup = 'tables')}
        single={sheet.sandbox ? () => void desk.execute(false) : undefined}
      />
      <Output
        {desk}
        explain={() => explain('time')}
      />
    </div>

    {#if !sheet.sandbox && mobileTab === 'splits'}
      <section
        class="mobile-splits"
        aria-label="Where Postgres split"
      >
        {#if hasSplits && a && b && desk.atlas}
          <Differences
            {desk}
            {a}
            {b}
            atlas={desk.atlas}
          />
        {:else}
          <div class="trace-empty">
            <p>Run both queries to compare branches.</p>
            <button
              class="primary"
              disabled={desk.busy}
              onclick={() => desk.execute(true)}
            >
              Run both
            </button>
          </div>
        {/if}
      </section>
    {/if}

    <section
      class={['trace-pane', mobileTab !== 'trace' && 'mobile-hidden']}
      aria-label="Postgres C execution trace"
    >
      {#if active && desk.atlas && active.run.trace.eventCount > 0}
        {#key active}
          <Replay
            {desk}
            atlas={desk.atlas}
            result={active}
            name={sheet.scenario.key}
            blocked={!!popup}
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
          {#if !sheet.sandbox}
            <h2>{sheet.scenario.name}</h2>
          {/if}
          <p>
            {sheet.sandbox ? 'Run SQL above to record a C trace.' : sheet.scenario.question}
          </p>
          {#if !sheet.sandbox}
            <div class="empty-actions">
              <button
                class="secondary"
                disabled={desk.busy}
                onclick={() => desk.execute(true)}
              >
                <Icon
                  name="play"
                  size={14}
                />Run both
              </button>
            </div>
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
            Reset the sample shop?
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
            setMode('scratch');
          }}
        />
      {:else if popup === 'empty' || popup === 'reset'}
        <div class="modal-body">
          <p>Clears your Scratchpad tables and SQL draft.</p>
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
        <About
          verification={data.verification}
          topic={help}
        />
      {/if}
    </dialog>
  {/if}
</div>

<style>
  .tracer-app {
    height: 100dvh;
    min-height: 720px;
    overflow: hidden;
  }
  .controls-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px var(--pad);
    background: var(--base);
    border-bottom: 1px solid var(--rule);
    flex: none;
    flex-wrap: wrap;
  }
  .back-story {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-height: 34px;
    padding: 0 10px 0 6px;
    border-radius: 6px;
    font-size: 13.5px;
    font-weight: 560;
    color: var(--accent);
    text-decoration: none;
    border: 1px solid #7ae4be38;
    background: #7ae4be0f;
  }
  .back-story:hover {
    background: #7ae4be1d;
  }
  .mode-switch {
    display: inline-flex;
    padding: 2px;
    border-radius: 7px;
    background: var(--surface);
    border: 1px solid var(--rule);
  }
  .mode-switch button {
    min-height: 30px;
    padding: 0 11px;
    border-radius: 5px;
    font-size: 13px;
    font-weight: 560;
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
  }
  .preset-picker select {
    appearance: none;
    min-height: 34px;
    padding: 0 30px 0 12px;
    border-radius: 7px;
    border: 1px solid var(--rule);
    background: var(--surface);
    color: var(--ink);
    font-size: 13.5px;
    font-weight: 560;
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
  .scratch-tools {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .tool-btn {
    font-size: 13px;
  }
  .mobile-tabs {
    display: none;
  }
  .workspace {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
  }
  .top-pane {
    display: grid;
    grid-template-columns: minmax(0, 1.04fr) minmax(0, 0.96fr);
    height: clamp(206px, 28vh, 276px);
    min-height: 0;
    border-bottom: 1px solid var(--rule);
    flex: none;
  }
  .trace-pane {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    background: var(--surface);
  }
  .trace-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 10px;
    padding: 32px 24px;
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
  .empty-actions {
    margin-top: 6px;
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
  .mobile-splits {
    display: none;
  }

  @media (max-width: 860px) {
    .tracer-app {
      height: auto;
      min-height: 100dvh;
      overflow: visible;
    }
    .controls-bar {
      padding: 8px 12px;
      gap: 7px;
    }
    .preset-picker {
      flex: 1 1 180px;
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
    .top-pane {
      display: flex;
      flex-direction: column;
      height: auto;
      border-bottom: none;
    }
    .top-pane :global(.editor) {
      border-right: none;
      border-bottom: 1px solid var(--rule);
      height: 240px;
    }
    .top-pane :global(.output) {
      min-height: 260px;
    }
    .mobile-splits {
      display: flex;
      flex-direction: column;
      min-height: 60dvh;
      background: var(--surface);
    }
    .mobile-hidden {
      display: none !important;
    }
    .trace-pane :global(.transport) {
      position: static;
    }
  }
</style>
