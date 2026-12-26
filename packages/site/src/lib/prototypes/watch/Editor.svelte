<script lang="ts">
  import type { Workspace } from './Workspace.svelte.ts';

  const { work }: { readonly work: Workspace } = $props();
  let top = $state(0);
  let left = $state(0);

  const split =
    /(\b(?:SELECT|WHERE|FROM|JOIN|ON|AND|LIMIT|GROUP|BY|ORDER|AS|INSERT|CREATE|INTO|DELETE|UPDATE|DESC|ASC|EXPLAIN|WITH|RETURNING|SET|TABLE|INNER|LEFT|RIGHT|OR|VALUES|IS|TRUE|FALSE|NULL)\b|\b\d+(?:\.\d+)?\b|'[^']*'|--[^\n]*|\b\w+(?=\())/giu;

  const lines = $derived(work.sql.split('\n'));
  const painted = $derived(work.sql.length < 20000);
</script>

<div class="editor">
  <div
    class="numbers"
    aria-hidden="true"
    style:transform={'translateY(' + -top + 'px)'}
  >
    {#each lines.slice(0, 2000) as _, i (i)}<div>{i + 1}</div>{/each}
  </div>
  <div class="sheet">
    {#if painted}
      <pre
        aria-hidden="true"
        style:transform={'translate(' + -left + 'px,' + -top + 'px)'}
      >{#each work.sql.split(split) as part,i (i)}{#if i%2===0}{part}{:else}<span class={part.startsWith('--')?'muted':/^[\d']/u.test(part)?'literal':'word'}>{part}</span>{/if}{/each}</pre>
    {/if}
    <textarea
      aria-label="SQL to run"
      bind:value={work.sql}
      wrap="off"
      spellcheck="false"
      autocapitalize="off"
      autocomplete="off"
      autocorrect="off"
      class={{ painted }}
      onscroll={(e) => {
        top = e.currentTarget.scrollTop;
        left = e.currentTarget.scrollLeft;
      }}
      onkeydown={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          work.submit();
        }
      }}
    ></textarea>
  </div>
</div>

<style>
  .editor {
    display: flex;
    position: relative;
    overflow: hidden;
    font: 500 15px/1.53 var(--font-mono);
    font-variant-ligatures: none;
    color: #252736;
    flex: 1;
    min-height: 84px;
    box-shadow: inset 0 0 0 2px transparent;
  }
  .editor:focus-within {
    box-shadow: inset 0 0 0 2px #c1bafa;
  }
  .numbers {
    flex: none;
    padding: 10px 0;
    width: 44px;
    text-align: right;
    padding-right: 13px;
    font-weight: 400;
    color: #92939e;
    user-select: none;
  }
  .sheet {
    position: relative;
    min-width: 0;
    flex: 1;
    overflow: hidden;
  }
  pre,
  textarea {
    position: absolute;
    margin: 0;
    padding: 10px 0;
    inset: 0;
    white-space: pre;
    tab-size: 2;
    font: inherit;
    letter-spacing: inherit;
    background: transparent;
    overflow: auto;
  }
  pre {
    pointer-events: none;
    width: max-content;
    height: max-content;
    overflow: visible;
  }
  textarea {
    caret-color: #24242b;
    resize: none;
    width: 100%;
    height: 100%;
    outline: none;
    border: none;
  }
  .painted {
    color: transparent;
    -webkit-text-fill-color: transparent;
  }
  .painted::selection {
    background: #6366f134;
  }
  .word {
    color: #6741c8;
  }
  .literal {
    color: #b43e1d;
  }
  .muted {
    color: #7b808a;
  }
  @media (forced-colors: active) {
    pre {
      display: none;
    }
    .painted {
      -webkit-text-fill-color: currentColor;
      color: CanvasText;
    }
  }
  @media (width < 800px) {
    .editor {
      font-size: 16px;
      min-height: 94px;
    }
    .numbers {
      width: 37px;
    }
  }
</style>
