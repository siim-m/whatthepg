<script lang="ts">
  import { onMount } from 'svelte';
  import { decisionOf, type Decision } from '#lib/debugger/LimitEvidence.ts';
  import { count, plural } from '#lib/figures/Format.ts';
  import { scans } from '#lib/run/Look.ts';
  import CostLine from './CostLine.svelte';
  import type { Experiment } from './Experiment.svelte.ts';
  import type { RecordOfRun } from './History.ts';
  import { choiceOf } from './Model.ts';

  const { demo, record }: { readonly demo: Experiment; readonly record: RecordOfRun } = $props();
  let cost = $state.raw<Decision>();
  let estimate = $state<number>();
  let pending = $state(true);
  let failed = $state(false);
  const test = $derived(choiceOf(cost));
  const checked = $derived(record.work.checked);

  const expected = $derived(
    estimate ? Math.round((demo.sample.orders * record.work.returned) / estimate) : undefined
  );

  const inspect = (event?: number) => demo.inspectRecord(demo.limits, record, event);

  const read = async () => {
    pending = true;
    failed = false;

    try {
      const result = demo.limits.open(record);
      const atlas = demo.atlas;

      if (!result || !atlas) return;
      estimate = scans(result.run)[0]?.['Plan Rows'];
      cost = await decisionOf(demo.lab, atlas, result.run);
    } catch {
      failed = true;
    } finally {
      pending = false;
    }
  };

  onMount(() => {
    void read();
  });
</script>

{#if pending}
  <div
    class="explain busy"
    role="status"
  >
    <span class="spinner"></span>Reading the recorded costs…
  </div>
{:else if cost && test}
  <div class="explain">
    <h3>{record.title} · {record.work.method}</h3>
    {#if test.operator === '<'}
      <p>
        The date plan scored <strong>{cost.date.toFixed(2)}</strong>, including the sort. Reading in
        ID order scored <strong>{cost.id.toFixed(2)}</strong>. Postgres compared the two estimates.
      </p>
      <p>Was the date plan cheaper overall?</p>
    {:else}
      {#if expected && checked !== undefined}
        <p>
          With evenly spaced matches, finding {plural(record.work.returned, 'row', 'rows')} would
          take about <strong>{count(expected)}</strong> checks. The matching orders were at the end,
          so the ID index took <strong>{count(checked)}</strong> checks.
        </p>
      {/if}
      <p>
        Postgres expected the ID plan to start sooner. Did it also expect the date plan to cost over
        1% more?
      </p>
    {/if}
  </div>
  <div class="details">
    <div class="file">{test.call.source.path.split('/').at(-1)}</div>
    <CostLine
      {test}
      saved={!record.live}
      {inspect}
    />
  </div>
{:else}
  <div class="explain">
    <p>
      {failed
        ? 'Couldn’t load the Postgres source.'
        : 'The recording doesn’t show enough of the decision to explain this run.'}
    </p>
    {#if failed}
      <button
        class="secondary"
        onclick={read}
      >
        Retry
      </button>
    {/if}
    <button
      class="quiet"
      onclick={() => inspect()}
    >
      Inspect recording
    </button>
  </div>
{/if}

<style>
  .explain {
    padding: 20px 24px;
    color: var(--body-text);
    font-size: 16px;
    line-height: 1.5;
  }
  h3 {
    font-size: 20px;
    letter-spacing: -0.4px;
    font-weight: 625;
    color: var(--ink);
  }
  strong {
    color: var(--ink);
    font-weight: 600;
  }
  p {
    margin-top: 11px;
  }
  .details {
    background: var(--shade);
  }
  .file {
    background: var(--base);
    padding: 16px 24px 0;
    color: var(--muted);
    font: 13px var(--mono);
  }
  @media (max-width: 600px) {
    .explain {
      padding: 16px 18px;
      font-size: 15px;
    }
    .file {
      padding: 14px 15px 0;
    }
  }
</style>
