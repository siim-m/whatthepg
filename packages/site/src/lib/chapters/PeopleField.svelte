<!-- @component A dot for everyone in the table, in the colour of how often they were seen. -->
<script lang="ts">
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

  const field = (canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d');
    const style = getComputedStyle(document.documentElement);

    const inks = ['quiet', 'blue', 'orange'].map((name) =>
      style.getPropertyValue(`--color-${name}`)
    );

    $effect(() => {
      if (context === null || width === 0) return;

      const pixels = width * devicePixelRatio;
      const cell = Math.round(pixels * Math.sqrt(heightToWidth / people.length));
      const columns = Math.floor(pixels / cell);

      canvas.width = columns * cell;
      canvas.height = Math.ceil(people.length / columns) * cell;
      canvas.style.width = `${canvas.width / devicePixelRatio}px`;

      for (const [at, [id]] of people.entries()) {
        context.fillStyle = inks[Math.min(2, Visit.pagesOf(visit, id).length)] ?? '';
        context.fillRect(
          (at % columns) * cell,
          Math.floor(at / columns) * cell,
          cell - 1,
          cell - 1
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
