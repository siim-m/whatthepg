<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import { count } from '#lib/figures/Format.ts';
  import type { Experiment } from '#lib/limit/Experiment.svelte.ts';
  import type { lookupFacts } from './Examples.ts';

  const {
    demo,
    number,
  }: { readonly demo: Experiment; readonly number: ReturnType<typeof lookupFacts> } = $props();
</script>

<div class="plate">
  <div class="plate-head">
    <strong>Same order, two searches</strong><span class="spacer"></span>
    <button onclick={() => (demo.panel = 'query')}>View SQL</button>
  </div>
  <div class="searches">
    <section>
      <code class="first">id = {demo.submitted}</code>
      <p>Look up the original ID in the index.</p>
    </section>
    <section>
      <code class="second">{number.filter}</code>
      <p>
        <code>::numeric</code> converts the ID to a decimal. Postgres checked
        {count(number.right.checked ?? 0)} orders in this run.
      </p>
    </section>
  </div>
  <div class="plate-foot">
    <span>{demo.saved ? 'Saved results' : 'Run in this tab'}</span><span class="spacer"></span>
    <button onclick={demo.watch}>
      Watch the code<Icon
        name="arrow"
        size={15}
      />
    </button>
  </div>
</div>

<style>
  .searches {
    padding-inline: clamp(18px, 2.6vw, 36px);
  }
  section {
    padding-block: clamp(22px, 2.2vw, 34px);
  }
  section + section {
    border-top: 1px solid var(--rule);
  }
  section > code {
    font: 550 clamp(16px, 1.45vw, 22px) var(--mono);
    letter-spacing: -0.55px;
    overflow-wrap: anywhere;
  }
  p {
    color: var(--body-text);
    font-size: 17px;
    margin-top: 12px;
    line-height: 1.45;
  }
  p code {
    color: var(--ink);
    font-size: 0.87em;
  }
  .plate-foot button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 30px;
  }
  @media (max-width: 600px) {
    p {
      font-size: 15px;
      margin-top: 8px;
    }
    section {
      padding-block: 17px;
    }
    section > code {
      font-size: clamp(13px, 3.8vw, 16px);
    }
  }
</style>
