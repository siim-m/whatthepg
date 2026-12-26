<script lang="ts">
  import { rowsRead } from '#lib/chapters/RowsRead.ts';
  import Icon from '#lib/controls/Icon.svelte';
  import { count } from '#lib/figures/Format.ts';
  import { scans } from '#lib/run/Look.ts';
  import type { Run } from '#lib/run/Run.ts';
  import { Task } from '#lib/run/Task.svelte.ts';
  import { progress, type Example } from './Example.svelte.ts';

  const { example }: { readonly example: Example } = $props();

  let number = $state<number | undefined>(42);
  let experiment = $state.raw<{ id: number; results: readonly Run[] }>();
  const task = new Task();
  const lab = $derived(example.lab);

  const valid = $derived(
    number !== undefined && Number.isInteger(number) && number >= 1 && number <= 100000
  );

  const expressions = (id: number) => [String(id), id + '.0', 'CAST(' + id + '.0 AS integer)'];

  function test() {
    if (task.isRunning || !valid || number === undefined) return;
    const id = number;

    if (lab.engine._tag === 'Failed') lab.tryAgain();
    else lab.wake();
    task.start(async () => {
      const results = [];

      for (const value of expressions(id)) {
        const run = await lab.run(
          { name: 'watch-lookup', setup: [] },
          'SELECT * FROM orders WHERE id = ' + value,
          { isRecorded: false }
        );

        if (run.reply.error) throw new Error(run.reply.error.message);
        results.push(run);
      }

      experiment = { id, results };
    });
  }
</script>

<form
  onsubmit={(e) => {
    e.preventDefault();
    test();
  }}
>
  <label>
    Order number
    <input
      aria-label="Order number"
      type="number"
      inputmode="numeric"
      min="1"
      max="100000"
      required
      bind:value={number}
      disabled={task.isRunning}
    />
  </label>
  <button
    type="submit"
    disabled={!valid || task.isRunning}
  >
    <Icon
      name="play"
      size={16}
    />
    {task.isRunning ? progress(lab) : 'Run all three'}
  </button>
</form>
{#if !valid}<p>Pick a whole number between 1 and 100,000.</p>{/if}
{#if task.failure}<p role="alert">{task.failure}</p>{/if}
<div
  aria-live="polite"
  class="results"
>
  {#if experiment && experiment.id === number}
    <div class="tr heading"><span>WHERE id =</span><span>Plan</span><span>Rows checked</span></div>
    {#each experiment.results as run, i (run)}
      <div class="tr">
        <code>{expressions(experiment.id)[i]}</code><span>
          {scans(run)[0]?.['Node Type'] === 'Index Scan'
            ? 'Index'
            : scans(run)[0]?.['Node Type'] === 'Seq Scan'
              ? 'Full scan'
              : scans(run)[0]?.['Node Type']}
        </span><b>{count(rowsRead(run))}</b>
      </div>
    {/each}
    <p>
      These three queries ran in this tab. The last one asked Postgres to convert your number to an
      integer before comparing it with the ID.
    </p>
  {:else}
    <div class="pending">
      {#each expressions(valid && number ? number : 42) as expression (expression)}
        <code>WHERE id = <b>{expression}</b></code>
      {/each}
    </div>
    <p>The first run loads Postgres and the sample shop into this tab, about 9 MB.</p>
  {/if}
</div>

<style>
  form,
  form label,
  form button {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  form {
    justify-content: space-between;
    flex-wrap: wrap;
  }
  form label {
    font: 550 16px var(--font-sans);
  }
  input {
    font: 500 17px var(--font-mono);
    border: 1px solid #9c978a;
    padding: 9px 10px;
    width: 124px;
    background: #fffef9;
    border-radius: 4px;
  }
  form button {
    font: 600 16px var(--font-sans);
    background: var(--blue);
    color: white;
    min-height: 44px;
    padding: 10px 20px;
    border-radius: 4px;
  }
  form button:hover {
    background: #0b298d;
  }
  form button:disabled {
    opacity: 0.6;
  }
  .results {
    margin-top: 24px;
  }
  .pending,
  .tr {
    font: 500 15px/1.45 var(--font-mono);
  }
  .pending {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .tr {
    display: grid;
    grid-template-columns: 1.65fr 1fr 1fr;
    gap: 10px;
    align-items: baseline;
    border-bottom: 1px solid #c8c2b6;
    padding: 10px 0;
  }
  b {
    color: var(--blue);
    font-weight: 700;
  }
  .tr:last-of-type {
    border-bottom: 0;
  }
  .tr span:last-child,
  .tr b {
    text-align: right;
  }
  .heading,
  p {
    font: 400 15px/1.48 var(--font-sans);
    color: #545246;
  }
  p {
    margin-top: 14px;
  }
  @media (width < 650px) {
    .pending,
    .tr {
      font-size: 13px;
    }
    .tr {
      grid-template-columns: 1.55fr 0.85fr 0.78fr;
      gap: 7px;
    }
    .heading {
      font-size: 12px;
      font-weight: 600;
    }
    .tr code {
      overflow-wrap: anywhere;
    }
    form button {
      width: 100%;
      justify-content: center;
    }
    form label {
      width: 100%;
      justify-content: space-between;
    }
  }
</style>
