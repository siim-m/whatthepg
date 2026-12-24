<script lang="ts">
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import Nearby from '#lib/figures/Nearby.svelte';
  import Journey from './Journey.svelte';
  import TimeMachine from './TimeMachine.svelte';

  const lab = getLab();

  const [atlas, [run]] = await Promise.all([lab.atlas(), lab.recording('lookup')]);

  let event = $state(28_430);
  let machine = $state.raw<HTMLElement>();

  const visit = (at: number): void => {
    event = at;
    machine?.scrollIntoView({ block: 'center' });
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
      Those are eight stops out of {run.trace.eventCount.toLocaleString('en-US')}. The recorder kept
      every call, every branch and every number that was assigned or compared, so you can move
      through the run in both directions and read any moment of it.
    </p>
  </div>
  <div
    class="column-wide mt-8"
    bind:this={machine}
  >
    <Nearby height={52}>
      <TimeMachine
        {atlas}
        {run}
        {event}
        onMove={(at) => (event = at)}
      />
    </Nearby>
  </div>
{/if}
