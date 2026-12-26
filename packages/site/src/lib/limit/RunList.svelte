<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import { count } from '#lib/figures/Format.ts';
  import type { Experiment } from './Experiment.svelte.ts';
  import { elapsed, localTime, timingBetween } from './History.ts';
  import { ms, queryLimit } from './Model.ts';
  import type { Notebook } from './Notebook.svelte.ts';

  const { demo, book }: { readonly demo: Experiment; readonly book: Notebook } = $props();
  const choice = $derived(book.selected);
  const base = $derived(book.reference);

  const delta = $derived(base && choice ? timingBetween(base, choice) : undefined);

  const longest = $derived(book.records.reduce((max, r) => Math.max(max, localTime(r) ?? 0), 0.1));

  const rowsDiff = $derived(
    base?.work.checked !== undefined && choice?.work.checked !== undefined
      ? choice.work.checked - base.work.checked
      : undefined
  );

  let region = $state.raw<HTMLDivElement>();
  const rowOf = (id: number) => region?.querySelector('[data-id="' + id + '"]');

  $effect(() => {
    const target = choice && rowOf(choice.id);

    if (!(target instanceof HTMLElement) || !region) return;
    const top = target.offsetTop;

    if (
      top < region.scrollTop ||
      top + target.offsetHeight > region.scrollTop + region.clientHeight
    )
      region.scrollTop = top;
  });
</script>

<section class="plate history">
  <div class="plate-head">
    <strong>Run history</strong>
    <span class="spacer"></span>
    {#if book.records.length}
      <button onclick={() => (demo.panel = 'time')}>
        <Icon
          name="info"
          size={15}
        />How timing works
      </button>
    {/if}
  </div>
  {#if book.records.length}
    <div class="column-head"><span>Query</span><span>Time</span><span>Rows checked</span></div>
    <div
      class="ledger"
      bind:this={region}
    >
      {#each book.records as entry (entry.id)}
        <div
          class={[
            'entry',
            choice === entry && 'current',
            book.custom && 'custom',
            !book.custom && entry.work.method === 'ID index' && 'id',
            !book.custom && entry.work.method === 'Date index' && 'date',
          ]}
          data-id={entry.id}
        >
          <button
            class="select"
            aria-pressed={choice === entry}
            disabled={demo.busy}
            onclick={() => {
              if (book.baseline === entry.id) book.baseline = undefined;
              book.current = entry.id;
              if (!book.custom) demo.limit = queryLimit(entry.sql);
            }}
            title={entry.sql}
          >
            <span class="title">
              {entry.title}
              {#if !book.custom}<small>{entry.work.method}</small>{/if}
            </span>
            <span class="time">
              {elapsed(entry)}
              {#if entry.live}
                <span
                  class="bar"
                  aria-hidden="true"
                  style:width={(100 * (localTime(entry) ?? 0)) / longest + '%'}
                ></span>
              {/if}
            </span>
            <span>{entry.work.checked === undefined ? '—' : count(entry.work.checked)}</span>
            {#if book.custom}<code class="excerpt">{entry.sql}</code>{/if}
          </button>
        </div>
      {/each}
    </div>
    {#if choice}
      <div class="selected">
        <h3>{choice.title} <span>·</span> {choice.work.method}</h3>
        {#if book.custom}
          <pre>{choice.sql}</pre>
          {#if choice.sql !== demo.workspace.sheet.sql}
            <button
              class="text-link"
              disabled={demo.busy}
              onclick={() => demo.loadDraft(choice.sql)}
            >
              Load this SQL in the editor
              <Icon
                name="arrow"
                size={15}
              />
            </button>
          {/if}
        {/if}
        {#if book.records.length > 1}
          <label class="picker">
            Compare with
            <select
              disabled={demo.busy}
              value={base?.id ?? 0}
              onchange={(e) => (book.baseline = Number(e.currentTarget.value) || undefined)}
            >
              <option value={0}>Choose another run</option>
              {#each book.records as other (other.id)}
                {#if other.id !== choice.id}
                  <option value={other.id}>
                    {other.title} · {elapsed(other)}{book.custom
                      ? ' · ' + other.sql.trim().replace(/\s+/gu, ' ').slice(0, 42)
                      : ' · Run ' + other.id}
                  </option>
                {/if}
              {/each}
            </select>
          </label>
        {/if}
        {#if base}
          <div
            class="comparison"
            aria-live="polite"
          >
            <p>
              {choice.title} compared with {base.title}{base.title === choice.title
                ? ' (run ' + base.id + ')'
                : ''}
            </p>
            {#if book.custom}<pre>{base.sql}</pre>{/if}
            {#if delta}
              <strong>{ms(delta.delta)} {delta.faster === 1 ? 'less' : 'more'}</strong>
            {:else if choice.live && base.live && choice.timing?.samples === base.timing?.samples}
              <strong>Same time at this precision</strong>
            {/if}
            {#if rowsDiff !== undefined}
              <span>
                {rowsDiff === 0
                  ? 'Same number of rows checked'
                  : count(Math.abs(rowsDiff)) +
                    (rowsDiff < 0 ? ' fewer' : ' more') +
                    (Math.abs(rowsDiff) === 1 ? ' row checked' : ' rows checked')}
              </span>
            {/if}
            {#if !base.live || !choice.live}<span>Saved runs have no local timing.</span>{/if}
            {#if !base.payload}
              <span>
                Only SQL and measurements remain for {base.title}. Its recording was cleared to save
                memory.
              </span>
            {/if}
            {#if book.custom}
              <span>
                Both times include saving steps for replay. Earlier changes to the database can
                affect later queries.
              </span>
            {/if}
          </div>
        {:else if book.records.length === 1}
          <p>Run a second query to compare the two.</p>
        {/if}
        {#if choice.payload && (!book.custom || base?.payload)}
          <button
            class="secondary inspect"
            disabled={demo.busy}
            onclick={() => demo.inspectRecord(book, choice)}
          >
            <Icon
              name="code"
              size={16}
            />{base?.payload ? 'Watch both runs' : 'Watch the code'}
          </button>
        {:else if !choice.payload}
          <p>To save memory, this older run keeps only its SQL and measurements.</p>
        {/if}
      </div>
    {/if}
  {:else}
    <div class="empty">
      <h3>{book.custom ? 'Your first run will appear here.' : 'Try a number between 1 and 80.'}</h3>
      <p>
        {book.custom
          ? 'Run a query, change something and run it again. You can compare any two results here.'
          : 'Each run starts with the same sample data.'}
      </p>
    </div>
  {/if}
</section>

<style>
  .history {
    --columns: minmax(0, 1.05fr) minmax(0, 1fr) minmax(0, 1fr);
    --offset: 18px;
    align-self: start;
  }
  .column-head,
  .entry,
  .select {
    display: grid;
    align-items: center;
  }
  .column-head {
    grid-template-columns: var(--columns);
    gap: 0;
    padding: 13px 10px 11px var(--offset);
    font-size: 13px;
    color: var(--soft);
    border-bottom: 1px solid var(--hair);
  }

  .ledger {
    max-height: 256px;
    overflow: auto;
    position: relative;
    overscroll-behavior: contain;
  }
  .entry {
    grid-template-columns: minmax(0, 1fr);
    padding-right: 10px;
    border-bottom: 1px solid var(--hair);
  }
  .entry {
    --tone: var(--soft);
  }
  .entry.id {
    --tone: var(--first);
  }
  .entry.date {
    --tone: var(--second);
  }
  .entry.custom.current {
    --tone: var(--accent);
  }
  .entry.current {
    box-shadow: inset 3px 0 var(--tone);
    background: color-mix(in srgb, var(--tone) 6%, transparent);
  }
  .title small {
    color: var(--tone);
    display: block;
    font: 475 12px/1.26 var(--font-sans);
    letter-spacing: -0.12px;
    margin-top: 1px;
  }
  .custom .select {
    padding-block: 9px;
    row-gap: 10px;
  }
  .excerpt {
    display: block;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--muted);
    font-size: 12px;
    grid-column: 1 / -1;
    margin-right: 12px;
  }
  .select {
    grid-template-columns: var(--columns);
    color: var(--body-text);
    min-height: 51px;
    font: 470 14px var(--mono);
    letter-spacing: -0.3px;
    text-align: left;
    padding-left: var(--offset);
  }
  .select:hover {
    background: #ffffff06;
    color: var(--ink);
  }
  .title {
    font-weight: 600;
    color: var(--ink);
  }
  .time {
    position: relative;
    white-space: nowrap;
    margin-right: 13px;
  }
  .select .time:not(:first-child) {
    padding-right: 0;
  }
  .bar {
    display: block;
    position: absolute;
    height: 3px;
    background: var(--tone);
    left: 0;
    top: calc(100% + 4px);
    border-radius: 2px;
  }

  .picker {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 9px 14px;
    margin-top: 15px;
    color: var(--body-text);
    font-size: 15px;
  }
  .picker select {
    min-width: 0;
    max-width: 100%;
    flex: 1 1 152px;
    padding: 8px;
    border-radius: 6px;
    border: 1px solid var(--stroke);
    background: var(--surface);
    color: var(--ink);
    min-height: 40px;
    font-size: 14px;
    text-overflow: ellipsis;
  }
  .comparison pre {
    margin: 2px 0 7px;
    border-left: 2px solid var(--rule);
    padding-left: 12px;
  }
  @media (max-width: 500px) {
    .picker {
      font-size: 14px;
      gap: 6px;
    }
    .picker select {
      font-size: 16px;
      flex-basis: 100%;
    }
  }
  .column-head span:not(:first-child),
  .select span:not(:first-child) {
    text-align: right;
    padding-right: 13px;
  }
  .selected,
  .empty {
    padding: 21px var(--offset);
    line-height: 1.45;
  }
  .selected {
    background: var(--base);
  }
  h3 {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    color: var(--ink);
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.3px;
    overflow-wrap: anywhere;
  }
  h3 span {
    color: var(--soft);
  }
  pre {
    font: 13px/1.55 var(--mono);
    color: var(--muted);
    margin: 9px 0 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    max-height: 120px;
    overflow: auto;
  }
  p {
    color: var(--muted);
    font-size: 15px;
    margin-top: 8px;
  }
  .comparison {
    display: grid;
    gap: 4px;
    margin-top: 12px;
  }
  .comparison strong {
    font-size: 23px;
    letter-spacing: -0.7px;
    font-weight: 600;
    line-height: 1.2;
  }
  .comparison span {
    color: var(--body-text);
    font-size: 15px;
  }
  .selected .text-link {
    color: var(--accent);
    font-size: 14px;
  }
  .selected .inspect {
    font-size: 14px;
    min-height: 39px;
    margin-top: 16px;
  }
  @media (max-width: 1100px) {
    .history {
      --offset: 14px;
    }
    .select {
      font-size: 13px;
    }
    .column-head span:not(:first-child),
    .select span:not(:first-child) {
      padding-right: 9px;
    }
  }
  @media (max-width: 500px) {
    .history {
      --offset: 12px;
    }
    .select {
      font-size: 12px;
      line-height: 1.25;
      min-height: 48px;
    }
    .column-head {
      font-size: 12px;
      gap: 3px;
    }
    .column-head span:not(:first-child),
    .select span:not(:first-child) {
      padding-right: 6px;
    }
    .title small {
      font-size: 11px;
    }
    .time {
      margin-right: 6px;
    }

    .selected {
      padding: 16px;
    }
    .comparison {
      gap: 4px;
    }
    .ledger {
      max-height: 183px;
    }
    .column-head,
    .entry {
      padding-right: 6px;
    }
  }
  @media (max-width: 380px) {
    .select {
      font-size: 11.5px;
    }
    .history {
      --offset: 9px;
    }
    .selected .inspect {
      font-size: 13px;
    }
  }
</style>
