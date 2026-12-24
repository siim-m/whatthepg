<script lang="ts">
  interface Props {
    readonly label: string;
    readonly min: number;
    readonly max: number;
    readonly step?: number;
    readonly value: number;
    /** The value in words, for screen readers. */
    readonly text: string;
    readonly ink?: 'blue' | 'orange' | 'ink';
    readonly onSlide: (value: number) => void;
  }

  const { label, min, max, step = 1, value, text, ink = 'ink', onSlide }: Props = $props();

  let before: number | undefined;
</script>

<input
  class="slider"
  type="range"
  {min}
  {max}
  {step}
  {value}
  aria-label={label}
  aria-valuetext={text}
  style:--knob="var(--color-{ink})"
  style:--part="{((value - min) / (max - min)) * 100}%"
  oninput={(event) => onSlide(Number(event.currentTarget.value))}
  onpointerdown={() => (before = value)}
  onpointercancel={() => {
    // WARNING: a finger that scrolls the page past the slider moves it first, and then cancels.
    if (before !== undefined) onSlide(before);
  }}
/>

<style>
  .slider {
    display: block;
    width: 100%;
    height: 2.75rem;
    margin: 0;
    appearance: none;
    background: none;
    cursor: ew-resize;
  }

  .slider::-webkit-slider-runnable-track {
    height: 0.5rem;
    border-radius: 0.25rem;
    background: linear-gradient(to right, var(--knob) var(--part), var(--color-quiet) var(--part));
  }

  .slider::-moz-range-track {
    height: 0.5rem;
    border-radius: 0.25rem;
    background: linear-gradient(to right, var(--knob) var(--part), var(--color-quiet) var(--part));
  }

  .slider::-webkit-slider-thumb {
    width: 1.75rem;
    height: 1.75rem;
    margin-top: -0.625rem;
    appearance: none;
    border: 0.375rem solid var(--color-paper);
    border-radius: 50%;
    background: var(--knob);
    box-shadow: 0 0 0 0.1875rem var(--knob);
  }

  .slider::-moz-range-thumb {
    width: 1rem;
    height: 1rem;
    border: 0.375rem solid var(--color-paper);
    border-radius: 50%;
    background: var(--knob);
    box-shadow: 0 0 0 0.1875rem var(--knob);
  }

  .slider:focus-visible {
    outline: none;
  }

  .slider:focus-visible::-webkit-slider-thumb {
    outline: 3px solid var(--color-blue);
    outline-offset: 5px;
  }

  .slider:focus-visible::-moz-range-thumb {
    outline: 3px solid var(--color-blue);
    outline-offset: 5px;
  }
</style>
