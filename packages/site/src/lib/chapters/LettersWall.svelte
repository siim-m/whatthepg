<!-- @component Every page that a thousand notes take, with the rows on it, and those of the side table. -->
<script lang="ts">
  import * as OneLetter from './OneLetter.ts';

  interface Props {
    readonly point: OneLetter.Point;
    readonly ink: 'blue' | 'orange';
  }

  const { point, ink }: Props = $props();

  let width = $state(0);

  const pagesToKeepRoomFor = 250;
  const tileGap = 4;
  const tileRatio = 1.25;

  const wall = (canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d');

    $effect(() => {
      if (context === null || width === 0) return;

      const style = getComputedStyle(document.documentElement);
      const color = (name: string): string => style.getPropertyValue(`--color-${name}`);
      const scale = devicePixelRatio;
      const columns = width < 640 ? 25 : 50;
      const tile = (width + tileGap) / columns - tileGap;
      const tileHeight = tile * tileRatio;

      const lines = Math.ceil(
        Math.max(pagesToKeepRoomFor, point.pages + point.sidePages) / columns
      );

      const height = lines * (tileHeight + tileGap);

      canvas.width = width * scale;
      canvas.height = height * scale;
      canvas.style.height = `${height}px`;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);

      for (let page = 0; page < point.pages + point.sidePages; page += 1) {
        const x = (page % columns) * (tile + tileGap);
        const y = Math.floor(page / columns) * (tileHeight + tileGap);

        if (page >= point.pages) {
          context.fillStyle = color('muted');
          context.fillRect(x, y, tile, tileHeight);
          continue;
        }

        const rows = Math.min(point.rowsPerPage, OneLetter.noteCount - page * point.rowsPerPage);

        const rowHeight = tileHeight / point.rowsPerPage;

        context.fillStyle = color(`${ink}-wash`);
        context.fillRect(x, y, tile, tileHeight);
        context.fillStyle = color(ink);

        for (let row = 1; row <= rows; row += 1) {
          context.fillRect(
            x,
            y + tileHeight - row * rowHeight,
            tile,
            Math.max(0.5, rowHeight * 0.72)
          );
        }
      }
    });
  };
</script>

<div
  class="mt-3"
  role="img"
  aria-label="{point.pages} pages with {point.rowsPerPage} notes on each, and {point.sidePages} in a side table"
  bind:clientWidth={width}
>
  <canvas
    {@attach wall}
    class="block w-full"
  ></canvas>
</div>
<p class="text-label mt-3 flex flex-wrap gap-x-5">
  <span>
    <span class={['key', ink === 'blue' ? 'bg-blue' : 'bg-orange']}></span>Pages of the table
  </span>
  <span><span class="key bg-muted"></span>Pages of its side table</span>
</p>

<style>
  .key {
    display: inline-block;
    width: 0.6875rem;
    height: 0.6875rem;
    margin-right: 0.4375rem;
  }
</style>
