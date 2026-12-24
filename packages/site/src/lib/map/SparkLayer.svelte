<!-- @component Shows calls as arcs that jump over the map while a run plays. -->
<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import { untrack } from 'svelte';
  import type { Run } from '#lib/run/Run.ts';
  import type { MapLayout } from './MapLayout.ts';
  import * as Sparks from './Sparks.ts';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly layout: MapLayout;
    readonly run: Run;
    readonly clock: number;
  }

  const { atlas, layout, run, clock }: Props = $props();

  const spark = (canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d');

    if (context === null) return undefined;

    const scale = devicePixelRatio;

    canvas.width = Math.round(layout.width * scale);
    canvas.height = Math.round(layout.height * scale);
    const sparks = Sparks.make(context, atlas, layout, run, getComputedStyle(canvas).color, scale);
    const eventNow = (): number => untrack(() => clock) * run.trace.eventCount;
    let request = 0;

    sparks.restart(eventNow());

    const step = (now: number): void => {
      sparks.draw(eventNow(), now);
      request = requestAnimationFrame(step);
    };

    request = requestAnimationFrame(step);

    return () => cancelAnimationFrame(request);
  };
</script>

<canvas
  {@attach spark}
  class="text-blue absolute inset-0 h-full w-full motion-reduce:hidden"
  aria-hidden="true"
></canvas>
