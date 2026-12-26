<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import type { CostTest } from '#lib/debugger/LimitEvidence.ts';
  import CostExpression from './CostExpression.svelte';

  const {
    test,
    saved,
    inspect,
  }: {
    readonly test: CostTest;
    readonly saved: boolean;
    readonly inspect: (event: number) => void;
  } = $props();

  const byDate = $derived(test.operator === '<');
</script>

{#key test.line}
  <div class="source">
    <code class="function">{test.call.source.detail.name}()</code>
    <div class="statement">
      <span>{test.line}</span>
      <CostExpression
        expression={test.expression}
        operator={test.operator}
        animate
      />
    </div>
  </div>
  <div class="operands">
    <div class="second">
      <span>Date + sort</span>
      <code>{test.left}</code>
    </div>
    <code class="operator">{test.operator}</code>
    <div class="first">
      <span>{byDate ? 'ID index' : 'ID cost + 1%'}</span>
      <code>{test.right}</code>
    </div>
  </div>
  <div class="verdict">
    {#if byDate}
      <p>Yes. Postgres chose <strong class="second">the date index and a sort.</strong></p>
    {:else}
      <p>Yes. Postgres kept <strong class="first">the ID index.</strong></p>
    {/if}
  </div>
{/key}
<div class="plate-foot">
  <a
    class="origin"
    href="how-it-works#source"
    aria-label="How the code was recorded"
  >
    {saved ? 'Saved recording' : 'Recorded in this tab'}<Icon
      name="info"
      size={14}
    />
  </a>
  <span class="spacer"></span>
  <button
    class="inspect"
    onclick={() => inspect(test.event)}
  >
    Inspect line {test.line}
    <Icon
      name="arrow"
      size={15}
    />
  </button>
</div>

<style>
  .plate-foot .origin {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: var(--muted);
    font-size: inherit;
    font-weight: 450;
  }
  .plate-foot .origin:hover {
    color: var(--accent);
  }
  .source {
    background: var(--base);
    padding: 24px 0;
    animation: focus 0.38s ease-out;
    transform-origin: 40% 40%;
  }
  @keyframes focus {
    from {
      transform: scale(0.976);
      opacity: 0.45;
    }
    to {
      transform: scale(1);
      opacity: 1;
    }
  }
  .function {
    display: block;
    color: var(--func);
    font-size: 14px;
    margin: 0 24px 12px;
    letter-spacing: -0.35px;
  }
  .statement {
    padding: 14px 20px;
    display: flex;
    gap: 15px;
    border-left: 3px solid var(--gold);
    background: var(--mark);
    line-height: 1.63;
    font-size: clamp(13px, 1.09vw, 17px);
  }
  .statement span {
    font-family: var(--mono);
    font-size: 0.87em;
    color: var(--gold);
    line-height: 1.85;
  }
  .operands div {
    animation: reveal 0.32s ease-out both;
  }
  .operands .second {
    animation-delay: 0.32s;
  }
  .operands .first {
    animation-delay: 0.75s;
  }
  .verdict {
    animation: reveal 0.32s 1.08s ease-out both;
  }
  @keyframes reveal {
    from {
      opacity: 0;
      transform: translateY(-5px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .operands div,
    .verdict,
    .source {
      animation: none;
    }
  }
  .operands {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: end;
    padding: 19px 18px 0;
    text-align: center;
  }
  .operands span {
    display: block;
    font-size: 15px;
    margin-bottom: 5px;
  }
  .operands code {
    font: 600 clamp(21px, 2vw, 30px)/1.2 var(--mono);
    letter-spacing: -1px;
  }
  .operator {
    color: var(--soft);
  }
  .verdict {
    padding: 16px 24px 22px;
    text-align: center;
    font-size: 16px;
    line-height: 1.45;
    color: var(--body-text);
  }
  .verdict strong {
    font-weight: 600;
  }
  .inspect {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-height: 30px;
    font-size: 14px;
    font-weight: 550;
    color: var(--ink);
  }
  .plate-foot button.inspect:hover {
    color: var(--accent);
  }
  @media (max-width: 600px) {
    .source {
      padding: 16px 0;
    }

    .function {
      font-size: 12px;
      margin: 0 15px 10px;
    }
    .statement {
      gap: 8px;
      padding: 10px;
      font-size: 12.5px;
    }
    .operands {
      padding: 16px 9px 0;
    }
    .operands span {
      font-size: 13px;
    }
    .operands code {
      font-size: 19px;
    }
    .verdict {
      font-size: 14px;
      padding: 10px 16px 15px;
    }
    .inspect {
      font-size: 13px;
    }
  }
  @media (max-width: 365px) {
    .inspect {
      font-size: 12px;
      gap: 4px;
    }
  }
  @media (max-width: 600px) and (max-height: 740px) {
    .source {
      padding: 12px 0;
    }
    .operands {
      padding-top: 10px;
    }
    .verdict {
      padding-block: 8px 11px;
    }
  }
</style>
