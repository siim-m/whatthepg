<!-- @component A dot for everyone in the table, in the colour of how often they were seen. -->
<script lang="ts">
  import * as Canvas from '#lib/figures/Canvas.ts';
  import * as Format from '#lib/figures/Format.ts';
  import type * as NextPage from './NextPage.ts';
  import * as Visit from './Visit.ts';

  interface Props {
    readonly people: ReadonlyArray<NextPage.Person>;
    readonly visit: Visit.Visit;
  }

  const { people, visit }: Props = $props();

  let width = $state(0);

  const heightToWidth = 0.64;

  const inks = ['quiet', 'blue', 'orange'];

  // WARNING: dots of a part of a pixel would blur, so a dot is a whole number of the screen's pixels.
  const field = (canvas: HTMLCanvasElement) => {
    $effect(() => {
      if (width === 0) return;

      const pixels = width * devicePixelRatio;
      const cell = Math.round(pixels * Math.sqrt(heightToWidth / people.length)) / devicePixelRatio;
      const gap = 1 / devicePixelRatio;
      const columns = Math.floor(width / cell);
      const rows = Math.ceil(people.length / columns);
      const prepared = Canvas.prepare(canvas, columns * cell, rows * cell);

      if (prepared === undefined) return;

      const { context, color } = prepared;
      const colors = inks.map(color);

      for (const [at, [id]] of people.entries()) {
        context.fillStyle = colors[Math.min(2, Visit.pagesOf(visit, id).length)] ?? '';
        context.fillRect(
          (at % columns) * cell,
          Math.floor(at / columns) * cell,
          cell - gap,
          cell - gap
        );
      }
    });
  };
</script>

<div
  role="img"
  aria-label="{Format.count(Visit.peopleSeen(visit))} of {Format.count(people.length)} people seen"
  bind:clientWidth={width}
>
  <canvas
    {@attach field}
    class="block"
  ></canvas>
</div>
