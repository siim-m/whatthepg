<!-- @component Draws the map's lines: with WebGL, or without it where that fails. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import * as CanvasRenderer from './CanvasRenderer.ts';
  import type { LitLines } from './LineCounts.ts';
  import type { MapLayout } from './MapLayout.ts';
  import * as MapRenderer from './MapRenderer.ts';

  interface Props {
    readonly shapes: Uint8Array;
    readonly layout: MapLayout;
    readonly lit: ReadonlyArray<{ readonly lit: LitLines; readonly events: number }>;
    readonly clock: number;
    /** What the map shows, for those who can't see it. */
    readonly description: string;
  }

  const { shapes, layout, lit, clock, description }: Props = $props();

  const maxLosses = 2;

  let losses = 0;
  let surface = $state.raw<{ readonly hasGl: boolean }>({ hasGl: true });

  // WARNING: a canvas that has had a WebGL context can't get another kind, so every new start takes a new canvas.
  const startOver = (): void => {
    losses += 1;
    surface = { hasGl: losses < maxLosses };
  };

  const goWithoutGl = (): void => {
    surface = { hasGl: false };
  };

  const parseColor = (name: string): MapRenderer.Color => {
    const pen = document.createElement('canvas').getContext('2d');

    if (pen === null) return [0, 0, 0];

    // WARNING: the built stylesheet shortens colors such as #ffffff to #fff; a canvas spells them out.
    pen.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const hex = String(pen.fillStyle);
    const channel = (at: number): number => Number.parseInt(hex.slice(at, at + 2), 16) / 255;

    return [channel(1), channel(3), channel(5)];
  };

  const paint = (canvas: HTMLCanvasElement) => {
    const colors: MapRenderer.MapColors = {
      paper: parseColor('--color-paper'),
      quiet: parseColor('--color-quiet'),
      a: parseColor('--color-blue'),
      b: parseColor('--color-orange'),
      both: parseColor('--color-ink'),
    };

    const { hasGl } = untrack(() => surface);

    const renderer = hasGl
      ? MapRenderer.make(canvas, shapes, colors, startOver)
      : CanvasRenderer.make(canvas, shapes, colors);

    if (renderer === undefined) {
      if (hasGl) goWithoutGl();

      return undefined;
    }

    const draw = (): void => {
      const now = untrack(() => clock);

      renderer.draw({ x: 0, y: 0, scale: devicePixelRatio }, [now, now]);
    };

    let request: number | undefined;

    // WARNING: events can move the clock faster than a slow graphics card draws, and then it falls behind.
    const drawInNextFrame = (): void => {
      request ??= requestAnimationFrame(() => {
        request = undefined;
        draw();
      });
    };

    $effect(() => {
      canvas.width = Math.round(layout.width * devicePixelRatio);
      canvas.height = Math.round(layout.height * devicePixelRatio);
      renderer.setLayout(layout);
      renderer.setRuns(lit);
      draw();
    });

    $effect(() => {
      if (clock >= 0) drawInNextFrame();
    });

    return () => {
      if (request !== undefined) cancelAnimationFrame(request);

      renderer.dispose();
    };
  };
</script>

<div
  role="img"
  aria-label={description}
>
  {#key surface}
    <canvas
      {@attach paint}
      class="absolute inset-0 h-full w-full"
    ></canvas>
  {/key}
</div>
