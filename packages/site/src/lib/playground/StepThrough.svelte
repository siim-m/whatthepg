<!-- @component Steps through either of two runs. -->
<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import Button from '#lib/controls/Button.svelte';
  import TimeMachine from '#lib/journey/TimeMachine.svelte';
  import type { Pair } from '#lib/run/Decide.ts';
  import type { Run } from '#lib/run/Run.ts';

  const { atlas, pair }: { readonly atlas: Atlas.Atlas; readonly pair: Pair } = $props();

  const sides = [0, 1] as const;

  let side = $state<0 | 1>(0);
  let place = $state.raw<{ readonly run: Run; readonly event: number }>();

  const run = $derived(pair[side]);
  const event = $derived(place?.run === run ? place.event : 0);
</script>

<div
  class="mb-4 flex gap-2"
  role="group"
  aria-label="Which run to step through"
>
  {#each sides as candidate (candidate)}
    <Button
      isPressed={side === candidate}
      onPress={() => (side = candidate)}
    >
      {candidate === 0 ? 'Run A' : 'Run B'}
    </Button>
  {/each}
</div>
<TimeMachine
  {atlas}
  {run}
  {event}
  onMove={(at) => (place = { run, event: at })}
/>
