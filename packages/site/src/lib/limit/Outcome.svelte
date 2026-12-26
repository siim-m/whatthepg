<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import { sides } from '#lib/debugger/Desk.svelte.ts';
  import { workOf } from '#lib/debugger/Execution.ts';
  import type { Pair } from '#lib/debugger/Experiments.ts';
  import { count } from '#lib/figures/Format.ts';
  import type { Experiment } from './Experiment.svelte.ts';
  import { ms } from './Model.ts';

  const { demo, times }: { readonly demo: Experiment; readonly times: Pair<number> | undefined } =
    $props();

  const values = $derived(times ?? demo.pair?.map((result) => workOf(result.run).checked) ?? []);
  const longest = $derived(Math.max(0.001, ...values.map((v) => v ?? 0)));
</script>

<div class="plate">
  <div class="plate-head">
    <strong>
      {times ? (demo.saved ? 'Time in our test' : 'Time in this browser') : 'Orders checked'}
    </strong>
    <span class="spacer"></span>
    <button onclick={() => (demo.panel = 'query')}>
      <Icon
        name="code"
        size={16}
      />View SQL
    </button>
  </div>
  {#key demo.pair}
    <div class="tracks">
      {#each sides as side (side)}
        {const value = $derived(values[side])}
        <div class={['item', side === 0 ? 'first' : 'second']}>
          <div class="line">
            <code>{demo.name === 'lookup' ? 'id = ' : ''}{demo.labels[side]}</code>
            <strong>
              {value === undefined ? 'Unavailable' : times ? ms(value) : count(value)}
            </strong>
          </div>
          <div
            class="track"
            aria-hidden="true"
          >
            <div style:width={(100 * (value ?? 0)) / longest + '%'}></div>
          </div>
          {#if demo.pair}
            {const work = $derived(workOf(demo.pair[side].run))}
            {#if work.checked !== undefined && times}
              <div class="facts">
                {work.method} · {count(work.checked)}
                {work.checked === 1 ? 'order' : 'orders'} checked
              </div>
            {/if}
          {/if}
        </div>
      {/each}
    </div>
  {/key}
  <div class="plate-foot">
    {#if times}
      <button
        onclick={() => (demo.panel = 'time')}
        class="explanation"
      >
        <Icon
          name="info"
          size={15}
        />How we timed it
      </button>
    {:else}
      <span>{demo.saved ? 'Saved recording' : 'Recorded in this tab'}</span>
    {/if}
    <span class="spacer"></span>
    <button
      class="again"
      onclick={() => demo.compare()}
      disabled={demo.busy}
    >
      <Icon
        name="run"
        size={15}
      />{demo.saved || !times ? 'Measure here' : 'Run again'}
    </button>
  </div>
</div>

<style>
  .facts {
    color: var(--body-text);
    font-size: clamp(14px, 1.15vw, 17px);
    margin-top: 10px;
    line-height: 1.3;
  }
  @media (max-width: 600px) {
    .facts {
      font-size: 13px;
      margin-top: 7px;
    }
  }
  .tracks {
    display: flex;
    flex-direction: column;
    gap: clamp(23px, 2.4vw, 36px);
    padding: clamp(24px, 2.6vw, 42px);
  }
  .line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    line-height: 1.15;
    gap: 5px;
  }
  .line code {
    font-size: clamp(16px, 1.35vw, 22px);
    font-weight: 550;
    letter-spacing: -0.4px;
  }
  .line strong {
    font: 620 clamp(23px, 2.15vw, 34px)/1.2 var(--mono);
    letter-spacing: -1.6px;
  }
  .track {
    height: 16px;
    background: #282f38;
    border-radius: 4px;
    overflow: hidden;
    margin-top: 12px;
  }
  .track div {
    height: 100%;
    border-radius: 3px;
    background: currentColor;
    transform-origin: left;
    animation: draw 0.45s cubic-bezier(0.15, 0.6, 0.35, 1);
  }
  @keyframes draw {
    from {
      transform: scaleX(0);
    }
    to {
      transform: scaleX(1);
    }
  }
  .plate-foot button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 26px;
  }
  .explanation {
    text-align: left;
    white-space: normal;
  }
  .plate-foot .again {
    flex: none;
    color: var(--ink);
    font-weight: 570;
  }
  .plate-foot button:hover {
    color: var(--accent);
  }
  @media (max-width: 600px) {
    .tracks {
      padding: 17px;
      gap: 16px;
    }
    .track {
      height: 12px;
      margin-top: 8px;
    }
    .line strong {
      font-size: 22px;
      letter-spacing: -1px;
    }
    .plate-foot .explanation {
      white-space: normal;
      text-align: left;
    }
    .plate-foot button {
      min-height: 30px;
    }
  }
</style>
