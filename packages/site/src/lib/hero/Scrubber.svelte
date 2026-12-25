<!-- @component Drags through a run from its first event to its last, with its stages marked. -->
<script lang="ts">
  import * as Format from '#lib/figures/Format.ts';
  import type { Phase } from '#lib/run/Phases.ts';

  interface Props {
    readonly phases: ReadonlyArray<Phase>;
    readonly events: number;
    readonly clock: number;
    readonly onSeek: (clock: number) => void;
  }

  const { phases, events, clock, onSeek }: Props = $props();

  const steps = 1000;
  const eventNow = $derived(Math.round(clock * (events - 1)) + 1);

  let before: number | undefined;
</script>

<div
  class="scrubber"
  style:--clock={clock}
>
  <div
    class="track"
    aria-hidden="true"
  >
    {#each phases as phase (phase.name)}
      <div
        class="phase"
        style:flex-grow={phase.to - phase.from}
      >
        <span>{phase.name}</span>
      </div>
    {/each}
    <div class="fill"></div>
  </div>
  <input
    type="range"
    min="0"
    max={steps}
    value={Math.round(clock * steps)}
    aria-label="Position in the run"
    aria-valuetext="Event {Format.count(eventNow)} of {Format.count(events)}"
    oninput={(event) => onSeek(Number(event.currentTarget.value) / steps)}
    onpointerdown={() => (before = clock)}
    onpointercancel={() => {
      // WARNING: a finger that scrolls the page past the slider moves it first, and then cancels.
      if (before !== undefined) onSeek(before);
    }}
  />
</div>

<style>
  .scrubber {
    position: relative;
    height: 3rem;
  }

  .track {
    position: absolute;
    inset: 0;
    display: flex;
    gap: 2px;
  }

  .phase {
    display: flex;
    flex-basis: 0;
    flex-wrap: wrap;
    min-width: 0;
    overflow: hidden;
    border-top: 6px solid var(--color-quiet);
    color: var(--color-muted);
    font-size: 0.9375rem;
    white-space: nowrap;
  }

  /* A name too long for its phase wraps under this, and so out of sight. */
  .phase::before {
    width: 0;
    height: 100%;
    content: '';
  }

  .phase span {
    align-self: flex-end;
    padding-top: 0.5rem;
    padding-bottom: 0.625rem;
  }

  .fill {
    position: absolute;
    top: 0;
    left: 0;
    width: calc(var(--clock) * 100%);
    height: 6px;
    background: var(--color-blue);
  }

  input {
    position: absolute;
    top: -0.8125rem;
    left: -0.6875rem;
    width: calc(100% + 1.375rem);
    height: 2rem;
    margin: 0;
    appearance: none;
    background: none;
    cursor: ew-resize;
  }

  input:focus-visible {
    outline: none;
  }

  input:focus-visible::-webkit-slider-thumb {
    outline: 3px solid var(--color-blue);
    outline-offset: 5px;
  }

  input:focus-visible::-moz-range-thumb {
    outline: 3px solid var(--color-blue);
    outline-offset: 5px;
  }

  input::-webkit-slider-runnable-track {
    height: 2rem;
  }

  input::-webkit-slider-thumb {
    width: 1.375rem;
    height: 1.375rem;
    margin-top: 0.3125rem;
    appearance: none;
    border: 4px solid var(--color-paper);
    border-radius: 50%;
    background: var(--color-blue);
    box-shadow: 0 0 0 2px var(--color-blue);
  }

  input::-moz-range-thumb {
    width: 0.875rem;
    height: 0.875rem;
    border: 4px solid var(--color-paper);
    border-radius: 50%;
    background: var(--color-blue);
    box-shadow: 0 0 0 2px var(--color-blue);
  }

  @media (pointer: coarse) {
    input {
      top: -1.1875rem;
      height: 2.75rem;
    }

    input::-webkit-slider-runnable-track {
      height: 2.75rem;
    }

    input::-webkit-slider-thumb {
      margin-top: 0.6875rem;
    }
  }
</style>
