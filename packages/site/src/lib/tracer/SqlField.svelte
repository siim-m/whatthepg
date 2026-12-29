<script lang="ts">
  const {
    value,
    label,
    disabled = false,
    placeholder = 'Write SQL…',
    onchange,
    onsubmit,
    onescape,
  }: {
    readonly value: string;
    readonly label: string;
    readonly disabled?: boolean;
    readonly placeholder?: string;
    readonly onchange: (next: string) => void;
    readonly onsubmit: () => void;
    readonly onescape?: () => void;
  } = $props();

  const keyword =
    /^(?:select|from|inner|join|on|left|right|full|outer|where|by|group|order|having|offset|limit|prepare|execute|as|desc|asc|and|or|not|is|like|table|create|insert|into|values|update|delete|returning|drop|index|with|distinct|set|primary|key|alter|case|when|then|else|end|explain|analyze|statistics)$/iu;

  const token = /(--[^\n]*|'(?:''|[^'])*'|"(?:""|[^"])*"|\$\d+|\b[a-z_]\w*\b|\b\d+(?:\.\d+)?\b)/giu;

  const kind = (fragment: string) => {
    if (keyword.test(fragment)) return 'kw';

    if (fragment.startsWith('--')) return 'comment';

    if (fragment.startsWith("'")) return 'str';

    if (/^(?:\$|\d)/u.test(fragment)) return 'num';

    return '';
  };

  const lines = $derived(value.split('\n'));
  let top = $state(0);
  let left = $state(0);
  let editor = $state.raw<HTMLTextAreaElement>();

  const indent = '  ';

  const handleTab = (el: HTMLTextAreaElement, unindent: boolean) => {
    const text = el.value;
    const start = el.selectionStart;
    const end = el.selectionEnd;

    if (!unindent && (start === end || !text.slice(start, end).includes('\n'))) {
      el.setRangeText(indent, start, end, 'end');
      top = el.scrollTop;
      left = el.scrollLeft;
      onchange(el.value);

      return;
    }

    const lineStart = start === 0 ? 0 : text.lastIndexOf('\n', start - 1) + 1;
    const selEnd = end > start && text[end - 1] === '\n' ? end - 1 : end;
    const selected = text.slice(lineStart, selEnd).split('\n');

    if (!unindent) {
      const updated = selected.map((line) => indent + line).join('\n');
      el.setRangeText(updated, lineStart, selEnd, 'preserve');
      el.setSelectionRange(start + indent.length, end + indent.length * selected.length);
      top = el.scrollTop;
      left = el.scrollLeft;
      onchange(el.value);

      return;
    }

    let firstRemoved = 0;
    let totalRemoved = 0;

    const updated = selected
      .map((line, index) => {
        const match = /^(?: {1,2}|\t)/u.exec(line);
        const removed = match ? match[0].length : 0;

        if (index === 0) firstRemoved = removed;
        totalRemoved += removed;

        return line.slice(removed);
      })
      .join('\n');

    if (totalRemoved === 0) return;

    el.setRangeText(updated, lineStart, selEnd, 'preserve');
    el.setSelectionRange(
      Math.max(lineStart, start - firstRemoved),
      Math.max(lineStart, end - totalRemoved)
    );
    top = el.scrollTop;
    left = el.scrollLeft;
    onchange(el.value);
  };

  const onkeydown = (event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) => {
    if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (disabled || !editor) return;
      event.preventDefault();
      handleTab(event.currentTarget, event.shiftKey);

      return;
    }

    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      onsubmit();
    }

    if (event.key === 'Escape') onescape?.();
  };

  export const focus = () => {
    editor?.focus({ preventScroll: true });
  };
</script>

<div class="input-area">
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
    >{#each value.split(token) as fragment, i (i)}{#if i % 2}<span class={kind(fragment)}>{fragment}</span>{:else}{fragment}{/if}{/each}</pre>
    <textarea
      bind:this={editor}
      aria-label={label}
      spellcheck="false"
      autocorrect="off"
      autocomplete="off"
      autocapitalize="off"
      wrap="off"
      readonly={disabled || !editor}
      {value}
      {placeholder}
      oninput={(e) => onchange(e.currentTarget.value)}
      {onkeydown}
      onscroll={(e) => {
        top = e.currentTarget.scrollTop;
        left = e.currentTarget.scrollLeft;
      }}
    ></textarea>
  </div>
</div>

<style>
  .input-area {
    flex: 1;
    display: grid;
    grid-template-columns: 38px minmax(0, 1fr);
    overflow: hidden;
    min-height: calc(var(--rows, 4) * 21.5px + 18px);
    position: relative;
    isolation: isolate;
    background: var(--base);
  }
  .input-area:focus-within {
    box-shadow: inset 2px 0 0 var(--accent);
  }
  .field {
    grid-column: 2;
    position: relative;
    overflow: hidden;
  }
  .gutter,
  .paint,
  textarea {
    font: 500 clamp(13px, 0.98vw, 14.5px)/1.52 var(--mono);
    letter-spacing: 0;
    font-variant-ligatures: none;
    font-feature-settings: 'liga' 0;
    white-space: pre;
    text-align: left;
    tab-size: 2;
    margin: 0;
    padding: 9px 14px 9px 8px;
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
    width: 38px;
    padding-right: 8px;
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
  @media (max-width: 860px) {
    .input-area {
      grid-template-columns: 32px minmax(0, 1fr);
    }
    .gutter,
    .paint,
    textarea {
      padding: 9px 12px 9px 6px;
    }
    .gutter {
      width: 32px;
      padding-right: 6px;
    }
  }
  @media (max-width: 860px), (hover: none) and (pointer: coarse) {
    .input-area {
      min-height: calc(var(--rows, 4) * 1.5rem + 18px);
    }
    .gutter,
    .paint,
    textarea {
      font-size: 1rem;
      line-height: 1.5;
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
