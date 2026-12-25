<script lang="ts">
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Nearby from '#lib/figures/Nearby.svelte';
  import * as Look from '#lib/run/Look.ts';
  import Journey from './Journey.svelte';
  import TimeMachine from './TimeMachine.svelte';

  const lab = getLab();

  const [atlas, [run]] = await Promise.all([lab.atlas(), lab.recording('lookup')]);

  const momentItFinds42 = (): number => {
    const frame =
      run === undefined ? undefined : Look.framesOf(atlas, run.trace, '_bt_compare').at(-1);

    return frame === undefined ? 0 : (run?.trace.frames.end[frame] ?? 0) + 1;
  };

  let event = $state(momentItFinds42());
  let machine = $state.raw<HTMLElement>();

  const visit = (at: number): void => {
    event = at;
    machine?.scrollIntoView();
    machine?.querySelector('section')?.focus({ preventScroll: true });
  };
</script>

{#if run !== undefined}
  <div class="column-wide mt-14">
    <Journey
      {atlas}
      {run}
      onVisit={visit}
    />
  </div>
  <div class="column text-body mt-10 space-y-5">
    <h3 class="text-[2rem] leading-tight font-extrabold">Every step in between</h3>
    <p>
      Those are eight moments out of {Format.count(run.trace.eventCount)}. The recorder also kept
      what happened in between: the calls, the turns the code took, and many of the numbers that
      were assigned or compared. You can go through the run in both directions and stop anywhere.
    </p>
    <p>
      The code is shaded by what the whole call ran. The blue values are what it had seen by the
      moment you are at.
    </p>
  </div>
  <div
    class="column-wide mt-8 scroll-mt-4"
    bind:this={machine}
  >
    <Nearby height={{ phone: 78, tablet: 61, desktop: 52 }}>
      <TimeMachine
        {atlas}
        {run}
        {event}
        onMove={(at) => (event = at)}
      />
    </Nearby>
  </div>
{/if}
