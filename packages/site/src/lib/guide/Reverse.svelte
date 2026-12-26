<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import { workOf } from '#lib/debugger/Execution.ts';
  import { count } from '#lib/figures/Format.ts';
  import type { Experiment } from '#lib/limit/Experiment.svelte.ts';
  import type { Analysis } from '#lib/limit/Model.ts';

  const { demo, report }: { readonly demo: Experiment; readonly report: Analysis } = $props();
  const latest = $derived(demo.reversed && workOf(demo.reversed.run));
</script>

<div class="plate">
  <div class="plate-head">
    <strong>Newest first</strong><span class="spacer"></span
    ><button onclick={() => (demo.panel = 'sample')}>
      <Icon
        name="db"
        size={15}
      />
      Sample shop
    </button>
  </div>
  <div class="statement">
    <code><b>SELECT</b> * <b>FROM</b> orders</code>
    <code><b>WHERE</b> placed_at &gt;= <i>'2025-09-08'</i></code>
    <code><b>ORDER BY</b> id <strong>DESC</strong></code>
    <code><b>LIMIT</b> 33;</code>
  </div>
  {#if latest}
    <div class="checks">
      <div class="first">
        <span>Oldest first {demo.saved ? '(saved)' : ''}</span><strong>
          {count(report.left.checked ?? 0)} checked
        </strong>
      </div>
      <div class="second">
        <span>Newest first</span><strong>
          {latest.checked === undefined ? 'See plan' : count(latest.checked) + ' checked'}
        </strong>
      </div>
    </div>
    <div class="plate-foot">
      <span>Same filter, different orders</span><span class="spacer"></span>
      <button onclick={demo.inspectChallenge}>
        Watch the code
        <Icon
          name="arrow"
          size={15}
        />
      </button>
    </div>
  {:else}
    <div class="plate-foot">This returns the newest 33 orders that match.</div>
  {/if}
</div>

<style>
  .statement {
    padding: clamp(20px, 2.4vw, 36px);
    font: 500 clamp(16px, 1.33vw, 20px)/1.95 var(--mono);
    letter-spacing: -0.4px;
  }
  code {
    display: block;
  }
  b {
    color: var(--keyword);
    font-weight: 550;
  }
  i {
    color: var(--gold);
    font-style: normal;
  }
  code strong {
    background: #7ae4be1e;
    color: var(--accent);
    border-radius: 4px;
    padding: 2px 6px;
  }
  .checks {
    padding: 16px clamp(20px, 2.4vw, 36px);
    border-top: 1px solid var(--rule);
  }
  .checks div {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    font-size: 16px;
    padding: 6px 0;
  }
  .checks strong {
    font: 600 16px var(--mono);
    letter-spacing: -0.35px;
  }
  .plate-foot button {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 30px;
  }
  @media (max-width: 600px) {
    .statement {
      padding: 14px;
      font-size: clamp(12.6px, 3.8vw, 16px);
    }
    .checks {
      padding: 10px 14px;
    }
    .checks div,
    .checks strong {
      font-size: clamp(12px, 3.5vw, 15px);
    }
  }
</style>
