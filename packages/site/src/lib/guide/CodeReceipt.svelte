<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import type { Excerpt } from './Stories.server.ts';

  const {
    excerpt,
    note,
    traceHref,
    onTrace,
    secondary = false,
  }: {
    readonly excerpt: Excerpt;
    readonly note?: string;
    readonly traceHref: string;
    readonly onTrace?: () => void;
    readonly secondary?: boolean;
  } = $props();
</script>

<section
  class="panel-box code-receipt"
  aria-label={'Postgres source in ' + excerpt.file}
>
  <div class="panel-head">
    <div class="loc">
      <strong class="fn">{excerpt.fn}()</strong>
      <span class="file">{excerpt.file}:{excerpt.line}</span>
    </div>
  </div>

  <div class="source">
    {#each excerpt.lines as line (line.number)}
      <div class={['src-line', line.focus && 'focus']}>
        <span class="num">{line.number}</span>
        <code>{line.text || ' '}</code>
      </div>
    {/each}
  </div>

  <div class="values">
    <div class="val">
      <span class="letter">A</span>
      <span class="who">{excerpt.labelA}</span>
      <code class="tag-a">{excerpt.valueA}</code>
    </div>
    <div class="val">
      <span class="letter b">B</span>
      <span class="who">{excerpt.labelB}</span>
      <code class="tag-b">{excerpt.valueB}</code>
    </div>
  </div>

  {#if note}
    <p class="note">{note}</p>
  {/if}

  <div class="panel-foot actions">
    <a
      class={secondary ? 'cta-secondary' : 'cta'}
      href={traceHref}
      onclick={() => onTrace?.()}
    >
      Open in SQL Tracer
      <Icon
        name="arrow"
        size={15}
      />
    </a>
  </div>
</section>

<style>
  .loc {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 4px 10px;
    min-width: 0;
  }
  .fn {
    font: 600 14px var(--mono);
    color: var(--func);
  }
  .file {
    font: 480 13px var(--mono);
    color: var(--soft);
  }
  .source {
    background: var(--base);
    padding: 14px 0;
    overflow-x: auto;
    font: 480 13.5px/1.68 var(--mono);
  }
  .src-line {
    display: grid;
    grid-template-columns: 54px minmax(0, 1fr);
    padding: 0 20px 0 0;
    color: var(--muted);
    white-space: pre;
  }
  .src-line.focus {
    background: var(--mark);
    border-left: 3px solid var(--gold);
    color: var(--ink);
    font-weight: 560;
  }
  .src-line.focus .num {
    padding-left: 9px;
    color: var(--gold);
  }
  .num {
    text-align: right;
    padding: 0 14px 0 12px;
    color: var(--number);
    user-select: none;
  }
  .values {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    border-top: 1px solid var(--hair);
  }
  .val {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    padding: 13px 20px;
    font-size: 13.5px;
  }
  .val + .val {
    border-left: 1px solid var(--hair);
  }
  .who {
    color: var(--muted);
    font-weight: 550;
  }
  .val code {
    font-weight: 600;
    margin-left: auto;
    overflow-wrap: anywhere;
  }
  .note {
    padding: 12px 20px;
    border-top: 1px solid var(--hair);
    font-size: 14.5px;
    line-height: 1.5;
    color: var(--muted);
  }
  .actions {
    padding-block: 14px;
  }
  @media (max-width: 680px) {
    .values {
      grid-template-columns: minmax(0, 1fr);
    }
    .val {
      padding: 11px 15px;
    }
    .val + .val {
      border-left: none;
      border-top: 1px solid var(--hair);
    }
    .source {
      font-size: 12.5px;
    }
    .src-line {
      grid-template-columns: 46px minmax(0, 1fr);
    }
  }
</style>
