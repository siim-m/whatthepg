<script lang="ts">
  import { tick } from 'svelte';
  import { maxLimit } from '#lib/chapters/LimitCliff.ts';
  import Icon from '#lib/controls/Icon.svelte';
  import { letter, sides, type Desk } from './Desk.svelte.ts';
  import { variantOf } from './Experiments.ts';

  const {
    desk,
    reset,
    showTables,
    single,
  }: {
    readonly desk: Desk;
    readonly reset: (empty: boolean) => void;
    readonly showTables: () => void;
    readonly single?: () => void;
  } = $props();

  const sheet = $derived(desk.sheet);
  const statement = $derived(sheet.sql);
  const lines = $derived(statement.split('\n'));
  const long = $derived(lines.length > 5);
  const variant = $derived(variantOf(sheet.scenario.key, sheet.side, statement));

  const nudge = (next: number) => {
    if (desk.busy || variant?.kind !== 'limit' || next < 1 || next > maxLimit) return;
    sheet.sql = statement.replace(/\d+(?=\s*;?\s*$)/u, String(next));
    sheet.highlight = 'Compare the costs';
    sheet.view = 'work';
    void desk.execute();
  };

  const submitSQL = (both = false) => {
    enlarged = false;

    if (single) single();
    else void desk.execute(both);
  };

  const keyword =
    /^(?:select|from|inner|join|on|left|right|full|outer|where|by|group|order|having|offset|limit|prepare|execute|as|desc|asc|and|or|not|is|like|table|create|insert|into|values|update|delete|returning|drop|index|with|distinct|set|primary|key|alter|case|when|then|else|end)$/iu;

  const token = /(--[^\n]*|'(?:''|[^'])*'|"(?:""|[^"])*"|\$\d+|\b[a-z_]\w*\b|\b\d+(?:\.\d+)?\b)/giu;

  const kind = (value: string) => {
    if (keyword.test(value)) return 'kw';

    if (value.startsWith('--')) return 'comment';

    if (value.startsWith("'")) return 'str';

    if (/^(?:\$|\d)/u.test(value)) return 'num';

    return '';
  };

  let top = $state(0);
  let left = $state(0);
  let enlarged = $state(false);
  let editor = $state.raw<HTMLTextAreaElement>();

  const resize = async () => {
    enlarged = !enlarged;
    await tick();
    editor?.focus({ preventScroll: true });
  };

  const submit = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submitSQL(event.shiftKey && !sheet.sandbox);
    }

    if (event.key === 'Escape') enlarged = false;
  };

  $effect(() => {
    const side = sheet.side;

    if (editor && side !== undefined) {
      editor.scrollTop = 0;
      editor.scrollLeft = 0;
      top = 0;
      left = 0;
    }
  });
</script>

<section
  class={['editor', enlarged && 'enlarged']}
  aria-label="SQL editor"
>
  <div class="toolbar">
    {#if single}
      <strong class="draft-title">SQL editor</strong>
      <span class="spacer"></span>
      <button
        class="quiet"
        onclick={showTables}
      >
        <Icon
          name="db"
          size={16}
        />{desk.tables.length} {desk.tables.length === 1 ? 'table' : 'tables'}
      </button>
    {:else}
      {#each sides as side (side)}
        <button
          class={['tab', sheet.side === side && 'active']}
          disabled={desk.busy}
          aria-pressed={sheet.side === side}
          onclick={() => desk.select(side)}
        >
          <span class={['letter', side === 1 && 'b']}>{letter(side)}</span>
          {sheet.label(side)}
        </button>
      {/each}
      <span class="spacer"></span>
      {#if sheet.sandbox || !sheet.pristine}
        <button
          class="quiet reset"
          disabled={desk.busy}
          onclick={() => reset(desk.empty)}
          title={
            sheet.sandbox ? 'Reset your database and both queries' : 'Restore the original queries'
          }
        >
          <Icon
            name="run"
            size={15}
          />Reset
        </button>
      {/if}
    {/if}
    <button
      class="square"
      title={enlarged ? 'Shrink editor' : 'Expand editor'}
      aria-label={enlarged ? 'Shrink editor' : 'Expand editor'}
      aria-pressed={enlarged}
      onclick={resize}
    >
      <Icon
        name={enlarged ? 'close' : 'expand'}
        size={16}
      />
    </button>
  </div>
  <div class={['input-area', long && 'long']}>
    <pre
      class="gutter"
      aria-hidden="true"
      style:transform={'translateY(' + -top + 'px)'}
      >{lines.map((_, i) => i + 1).join('\n')}</pre>
    <div class="field">
      <pre
        class="paint"
        aria-hidden="true"
        style:transform={'translate(' + -left + 'px,' + -top + 'px)'}
      >{#each statement.split(token) as fragment,i (i)}{#if i%2}<span class={kind(fragment)}>{fragment}</span>{:else}{fragment}{/if}{/each}</pre>
      <textarea
        bind:this={editor}
        aria-label={single ? 'SQL query' : 'SQL for ' + sheet.label(sheet.side)}
        spellcheck="false"
        autocorrect="off"
        autocomplete="off"
        autocapitalize="off"
        wrap="off"
        readonly={desk.busy || !editor}
        value={statement}
        placeholder="Write your query here…"
        oninput={(e) => {
          sheet.sql = e.currentTarget.value;
        }}
        onkeydown={submit}
        onscroll={(e) => {
          top = e.currentTarget.scrollTop;
          left = e.currentTarget.scrollLeft;
        }}
      ></textarea>
    </div>
  </div>
  <div class="command">
    {#if desk.busy}
      <button
        class="secondary stop"
        onclick={desk.stop}
      >
        <Icon
          name="stop"
          size={14}
        />Stop
      </button>
      <span class="spinner"></span
      ><span
        class="message"
        role="status"
      >
        {desk.progress}
      </span>
    {:else}
      <button
        class="primary"
        title="Run the active SQL (Ctrl or ⌘ + Enter)"
        disabled={!statement.trim()}
        onclick={() => submitSQL()}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M14 1 3 14h7l-1 9L21 9h-8z" />
        </svg>
        Run SQL
      </button>
      {#if !sheet.sandbox}
        <button
          class="secondary"
          disabled={!sheet.text.every((text) => text.trim())}
          title="Run A and B on separate copies of the shop"
          onclick={() => submitSQL(true)}
        >
          Run both
        </button>
      {/if}
      <span class="spacer"></span>
      {#if sheet.changed}
        <button
          class="quiet changed"
          onclick={() => {
            if (sheet.result) sheet.sql = sheet.result.sql;
          }}
        >
          Undo edits
        </button>
      {:else if sheet.sandbox}
        <button
          class="quiet info"
          onclick={showTables}
        >
          {single ? 'Changes last until reload' : 'Saved until reload'}
        </button>
      {:else if variant?.kind === 'limit' && sheet.comparable}
        <div class="tune">
          <button
            disabled={variant.limit <= 1}
            title={'Run with LIMIT ' + (variant.limit - 1)}
            aria-label="Decrease LIMIT and run"
            onclick={() => {
              if (variant?.kind === 'limit') nudge(variant.limit - 1);
            }}
          >
            −
          </button>
          <span><span class="parameter">LIMIT</span>{variant.limit}</span>
          <button
            disabled={variant.limit >= maxLimit}
            title={'Run with LIMIT ' + (variant.limit + 1)}
            aria-label="Increase LIMIT and run"
            onclick={() => {
              if (variant?.kind === 'limit') nudge(variant.limit + 1);
            }}
          >
            +
          </button>
        </div>
      {:else if variant?.kind === 'sixth'}
        <button
          class="quiet info"
          onclick={resize}
        >
          {5 + sheet.side} calls · {enlarged ? 'Shrink' : 'Expand'}<span class="complete">
            {' script'}
          </span>
        </button>
      {:else}
        <span class="message hint">Fresh shop each run</span>
      {/if}
    {/if}
  </div>
</section>
{#if enlarged}
  <button
    class="shade"
    aria-label="Return to the debugger"
    onclick={() => (enlarged = false)}
  ></button>
{/if}

<style>
  .draft-title {
    font-size: 15px;
    font-weight: 600;
    letter-spacing: -0.3px;
    padding-left: 9px;
  }
  .editor {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    border-right: 1px solid var(--rule);
    background: var(--base);
    position: relative;
  }
  .editor.enlarged {
    position: fixed;
    inset: 8vh max(16px, calc((100vw - 940px) / 2));
    border-radius: 12px;
    border: 1px solid var(--rule);
    overflow: hidden;
    z-index: 9;
    box-shadow: 0 12px 60px #0005;
  }
  .shade {
    position: fixed;
    inset: 0;
    background: #050709c9;
    backdrop-filter: blur(4px);
    z-index: 8;
  }
  .editor .toolbar {
    gap: 6px;
    flex-shrink: 0;
  }
  .input-area {
    flex: 1;
    display: grid;
    grid-template-columns: 45px minmax(0, 1fr);
    overflow: hidden;
    min-height: 0;
    position: relative;
    isolation: isolate;
  }
  .input-area:focus-within {
    box-shadow: inset 2px 0 0 var(--accent);
  }

  @media (max-width: 1090px) {
    .complete {
      display: none;
    }
  }
  .tune {
    display: flex;
    align-items: center;
    gap: 6px;
    border: 1px solid var(--rule);
    border-radius: 6px;
    color: var(--ink);
    font: 500 13px var(--mono);
    white-space: nowrap;
    line-height: 1;
  }
  .parameter {
    margin-right: 0.55ch;
  }
  .tune button {
    color: var(--accent);
    height: 32px;
    width: 32px;
    font-size: 19px;
    border-radius: 5px;
  }
  .tune button:hover {
    background: var(--raised);
  }
  .parameter {
    color: var(--muted);
  }
  @media (max-width: 415px), (min-width: 861px) and (max-width: 970px) {
    .parameter {
      display: none;
    }
    .tune {
      gap: 3px;
    }
    .tune button {
      width: 30px;
    }
  }
  @media (max-width: 345px) {
    .tune {
      gap: 1px;
    }
    .tune button {
      width: 25px;
    }
    .editor .command .primary,
    .editor .command .secondary {
      padding-inline: 9px;
    }
  }
  .field {
    grid-column: 2;
    position: relative;
    overflow: hidden;
  }
  .gutter,
  .paint,
  textarea {
    font: 500 clamp(14px, 1.15vw, 18px)/1.55 var(--mono);
    letter-spacing: 0;
    font-variant-ligatures: none;
    font-feature-settings: 'liga' 0;
    white-space: pre;
    text-align: left;
    tab-size: 2;
    margin: 0;
    padding: 16px 16px 16px 10px;
    border: none;
    overflow-wrap: normal;
    word-break: normal;
    box-sizing: border-box;
  }
  .gutter,
  .paint {
    position: absolute;
    inset: 0;
    user-select: none;
    pointer-events: none;
  }
  .gutter {
    color: #71808e;
    text-align: right;
    width: 45px;
    padding-right: 10px;
    font-weight: 400;
  }
  .paint {
    color: #e2e8ef;
  }
  .kw {
    color: #c6a9ff;
  }
  .num {
    color: #ffcb88;
  }
  .str {
    color: #98e6c6;
  }
  .comment {
    color: #8191a0;
  }
  .field textarea:focus-visible,
  textarea {
    outline: none;
    border-radius: 0;
  }
  textarea {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    resize: none;
    background: transparent;
    color: transparent;
    caret-color: white;
    overflow: auto;
    -webkit-text-fill-color: transparent;
  }
  textarea::placeholder {
    -webkit-text-fill-color: var(--soft);
    color: var(--soft);
  }
  textarea::selection {
    background-color: #75b9ff4f;
    color: transparent;
  }
  .command {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 8px;
    padding: 8px 18px 14px;
    min-height: 57px;
  }
  .command .info,
  .command .message,
  .command .changed,
  .reset {
    font-size: 13px;
    font-weight: 480;
  }
  .command .info,
  .message {
    color: var(--soft);
  }
  .command .changed {
    color: var(--gold);
  }
  .command .stop {
    color: var(--danger);
  }
  .command :global(svg) {
    margin-top: -1px;
  }
  .command .message {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  .command .info {
    display: block;
    flex-shrink: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  @media (max-width: 1020px) and (min-width: 861px) {
    .hint {
      display: none;
    }
    .command {
      padding-inline: 13px;
    }
  }
  @media (min-width: 861px) and (max-height: 829px) {
    .command {
      padding-block: 6px 10px;
      min-height: 51px;
    }
    .gutter,
    .paint,
    textarea {
      padding-block: 11px;
      font-size: 15px;
    }
  }
  @media (max-width: 860px) {
    .editor {
      border-right: none;
      border-bottom: 1px solid var(--rule);
    }
    .input-area {
      grid-template-columns: 33px minmax(0, 1fr);
      min-height: 120px;
    }
    .long {
      min-height: 186px;
    }
    .gutter,
    .paint,
    textarea {
      padding: 10px 12px 10px 5px;
      font-size: 16px;
      line-height: 1.55;
    }
    .gutter {
      width: 33px;
      padding-right: 6px;
    }
    .command {
      padding: 7px 14px 12px;
      gap: 7px;
      min-height: 52px;
    }
    .command .info,
    .command .message,
    .command .changed {
      font-size: 12px;
    }
    .command .primary,
    .command .secondary {
      min-height: 38px;
      padding-inline: 12px;
    }
    .editor.enlarged {
      inset: 10px;
      bottom: auto;
      height: calc(100dvh - 20px);
    }
    .editor .toolbar {
      gap: 0;
    }
  }
  @media (max-width: 360px) {
    .input-area .paint,
    .input-area textarea {
      letter-spacing: -0.7px;
      padding-right: 2px;
    }
    .editor .toolbar .tab {
      font-size: 12px;
      padding-inline: 5px;
    }
  }
  @media (max-width: 350px) {
    .command .info {
      display: none;
    }
  }
  @media (max-width: 390px) {
    .hint {
      display: none;
    }
    .reset {
      font-size: 12px;
      gap: 3px;
      padding-inline: 4px;
    }
  }
  @media (forced-colors: active) {
    textarea::selection {
      background-color: Highlight;
      color: HighlightText;
    }
    textarea {
      color: CanvasText;
      -webkit-text-fill-color: CanvasText;
    }
    .paint {
      visibility: hidden;
    }
  }
</style>
