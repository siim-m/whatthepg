<script lang="ts">
  import type { FunctionSource } from '#lib/data/AtlasFiles.ts';

  const {
    source,
    line,
    before = 3,
    after = 4,
    values,
    showNumbers = true,
  }: {
    readonly source: FunctionSource;
    readonly line: number;
    readonly before?: number;
    readonly after?: number;
    readonly values?: ReadonlyMap<number, string> | undefined;
    readonly showNumbers?: boolean;
  } = $props();

  const lines = $derived.by(() => {
    const from = Math.max(1, source.detail.line - 1, line - before);
    const end = Math.min(source.detail.end, line + after);

    const raw = source.lines
      .slice(from - 1, end)
      .map((text) => text.replaceAll('\t', '    ').trimEnd());

    const indent = Math.min(...raw.filter(Boolean).map((s) => s.length - s.trimStart().length));

    return raw.map((text, i) => ({
      at: from + i,
      indent: Math.max(0, Math.min(10, text.length - text.trimStart().length - indent)),
      parts: text
        .trim()
        .split(
          /(\/\*.*?\*\/|\/\*.*|^\*.*|".*?"|\b(?:if|else|while|return|case|break|switch|for|bool|int|void|const|static|char)\b|\b(?:true|false|NULL|[A-Z_]{3,}|\d+)\b|\b\w+(?=\())/gu
        ),
    }));
  });
</script>

<div class="lines">
  {#each lines as row (row.at)}
    <div
      class={['line', line === row.at && 'active']}
      data-line={row.at}
    >
      {#if showNumbers}<span class="number">{row.at}</span>{/if}
      <code style:--indent={row.indent}>
        {#each row.parts as part, i (i)}
          {#if i % 2 === 0}
            {part}
          {:else}
            <span
              class={
                part.startsWith('*') || part.startsWith('/*')
                  ? 'comment'
                  : /^(?:if|else|while|return|case|break|switch|for|bool|int|void|const|static|char)$/u.test(
                        part
                      )
                    ? 'keyword'
                    : /^([A-Z_0-9]|true|false|")/u.test(part)
                      ? 'constant'
                      : 'func'
              }
            >
              {part}
            </span>
          {/if}
        {/each}{#if values?.has(row.at)}<span class="note">{values.get(row.at)}</span>{/if}
      </code>
    </div>
  {/each}
</div>

<style>
  .lines {
    font: var(--code-font, 13px)/var(--code-spacing, 1.7) var(--font-mono);
    font-variant-ligatures: none;
    color: var(--plain, #3f4555);
    min-width: 0;
  }
  .line {
    display: flex;
    align-items: baseline;
    min-height: 1lh;
    padding: 0 14px 0 12px;
    border-left: 3px solid transparent;
  }
  code {
    font: inherit;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    min-width: 0;
    padding-left: calc(1.3ch + var(--indent) * 0.75ch);
    text-indent: -1.3ch;
  }
  .number {
    user-select: none;
    flex: none;
    color: var(--number, #828797);
    text-align: right;
    width: 5ch;
    margin-right: 2.4ch;
    font-size: 0.88em;
  }
  .active {
    background: var(--mark, #ecebff);
    border-color: var(--edge, #6852d6);
  }
  .active .number {
    color: var(--edge, #6852d6);
    font-weight: 600;
  }
  .comment {
    color: var(--comment, #778495);
  }
  .keyword {
    color: var(--keyword, #8e3492);
  }
  .constant {
    color: var(--constant, #bf4a1f);
  }
  .func {
    color: var(--func, #2a60ac);
  }
  .note {
    display: inline-block;
    background: var(--value-bg, #e1f3eb);
    color: var(--value-text, #015e48);
    padding: 0 5px;
    text-indent: 0;
    margin-left: 1ch;
    line-height: 1.42;
    border-radius: 3px;
    font-weight: 550;
    max-width: 100%;
    white-space: normal;
  }
  @media (width < 600px) {
    .line {
      padding: 0 8px 0 3px;
    }
    .number {
      margin-right: 1.2ch;
    }
    code {
      padding-left: calc(1.3ch + var(--indent) * 0.38ch);
    }
  }
</style>
