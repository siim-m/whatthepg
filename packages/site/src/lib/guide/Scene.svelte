<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import type { Experiment } from '#lib/limit/Experiment.svelte.ts';
  import StepBack from '#lib/limit/StepBack.svelte';
  import './scene.css';

  const {
    demo,
    copy,
    figure,
    action,
    onaction,
    more,
    disabled = false,
  }: {
    readonly demo: Experiment;
    readonly copy: Snippet;
    readonly figure: Snippet;
    readonly action: string;
    readonly onaction: () => void;
    readonly more?: Snippet;
    readonly disabled?: boolean;
  } = $props();

  const result = $derived(demo.step === 'outcome' && !!demo.pair);
  const start = $derived(demo.step === 'question');
  let slow = $state(false);

  $effect(() => {
    if (!demo.busy) {
      slow = false;

      return;
    }

    const timer = setTimeout(() => {
      slow = true;
    }, 480);

    return () => clearTimeout(timer);
  });
</script>

<div class="stage">
  <div class={['spread', start && 'intro', !start && demo.step !== 'outcome' && 'code-stage']}>
    <div class="top">
      {#if !start}<StepBack {demo} />{/if}
    </div>
    <div
      class="copy"
      aria-live="polite"
    >
      <div class="words">{@render copy()}</div>
    </div>
    <div class="illustration">{@render figure()}</div>
    <div class="actions">
      {#if demo.error}
        <p
          role="alert"
          class="alert"
        >
          {demo.error}
        </p>
      {/if}
      <div class="action-slot">
        <div
          class={['choices', demo.stage && 'waiting']}
          inert={!!demo.stage}
        >
          <button
            class="big-action"
            onclick={onaction}
            disabled={disabled || demo.busy}
          >
            {action}<Icon
              name="arrow"
              size={19}
            />
          </button>
          {#if start && demo.offerExample}
            <button
              class="text-link"
              disabled={demo.busy}
              onclick={() => demo.compare(true)}
            >
              {demo.name === 'lookup' && demo.lookupId !== 42
                ? 'Use the recording for ID 42'
                : 'Use the recorded example'}
            </button>
          {:else if result}
            <button
              class="watch"
              disabled={demo.busy}
              onclick={() => demo.watch()}
            >
              <Icon
                name="play"
                size={15}
              />Watch the code
            </button>
          {:else if !start}
            {@render more?.()}
          {/if}
        </div>
        {#if demo.stage}
          <div class="running">
            <div
              class="busy"
              role="status"
            >
              <span class="spinner"></span>{slow ? demo.progress : 'Running…'}
            </div>
            <button
              class="quiet"
              onclick={demo.stop}
            >
              Stop
            </button>
          </div>
        {/if}
      </div>
      {#if start}
        <p class="hint">Runs in this tab. The first run downloads about 9 MB.</p>
      {/if}
    </div>
  </div>
</div>

<style>
  .watch {
    min-height: 50px;
    background: var(--panel);
    border: 1px solid var(--stroke);
    border-radius: 8px;
    padding: 3px 17px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    font-weight: 600;
    font-size: 16px;
  }
  .watch :global(svg) {
    color: var(--accent);
  }
  .watch:hover:enabled {
    background: var(--raised);
    border-color: var(--accent);
  }
  .choices:has(.watch) {
    gap: 10px;
  }
  @media (max-width: 1100px) {
    .watch {
      font-size: 15px;
      padding-inline: 13px;
    }
  }
  @media (max-width: 600px) {
    .watch {
      min-height: 45px;
    }
    .choices:has(.watch) {
      gap: 8px;
    }
  }
  .action-slot {
    position: relative;
  }
  .waiting {
    visibility: hidden;
  }
  .running {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .running .busy {
    font-size: 15px;
    flex-wrap: nowrap;
    line-height: 1.35;
  }
  .running .quiet {
    color: var(--muted);
    min-height: 40px;
  }
  @media (max-width: 600px) {
    .running {
      justify-content: center;
      gap: 5px;
    }
    .running .busy {
      font-size: 14px;
      gap: 7px;
    }
  }
</style>
