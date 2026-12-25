<!-- @component The bytes of a page, coloured by what each belongs to. -->
<script lang="ts">
  import * as Canvas from '#lib/figures/Canvas.ts';
  import Legend from '#lib/figures/Legend.svelte';
  import type * as RawPage from './RawPage.ts';

  const { page }: { readonly page: RawPage.RawPage } = $props();

  let width = $state(0);

  const inks: Readonly<Record<RawPage.Part, string>> = {
    header: 'ink',
    pointer: 'ink',
    free: 'quiet',
    erased: 'quiet',
    other: 'muted',
    old: 'orange-deep',
    live: 'blue',
  };

  const washes: Readonly<Partial<Record<RawPage.Part, string>>> = {
    old: 'orange-wash',
    live: 'blue-wash',
    pointer: 'ground',
    header: 'ground',
  };

  const printableFrom = 32;
  const printableTo = 126;
  const narrow = 640;

  const sheet = (canvas: HTMLCanvasElement) => {
    $effect(() => {
      const columns = width < narrow ? 64 : 128;
      const cellWidth = width / columns;
      const cellHeight = cellWidth * 1.55;
      const rows = Math.ceil(page.bytes.length / columns);

      const prepared = Canvas.prepare(canvas, width, rows * cellHeight);

      if (prepared === undefined) return;

      const { context, color, monospace } = prepared;

      context.font = `600 ${cellWidth * 1.62}px ${monospace}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';

      for (const [at, byte] of page.bytes.entries()) {
        const x = (at % columns) * cellWidth;
        const y = Math.floor(at / columns) * cellHeight;
        const part = page.parts[at] ?? 'free';
        const wash = washes[part];

        if (wash !== undefined) {
          context.fillStyle = color(wash);
          context.fillRect(x, y, cellWidth + 0.5, cellHeight);
        }

        context.fillStyle = color(inks[part]);

        if (byte >= printableFrom && byte <= printableTo) {
          context.fillText(String.fromCharCode(byte), x + cellWidth / 2, y + cellHeight / 2 + 0.5);
        } else if (byte !== 0) {
          context.fillRect(
            x + cellWidth * 0.3,
            y + cellHeight * 0.36,
            cellWidth * 0.4,
            cellHeight * 0.28
          );
        }
      }
    });
  };
</script>

<div
  class="mt-4"
  role="img"
  aria-label="The page’s bytes, with {page.oldVersions} old versions of one user"
  bind:clientWidth={width}
>
  <canvas
    {@attach sheet}
    class="block"
  ></canvas>
</div>
<Legend
  entries={[
    ['blue', 'The user as they are now'],
    ['orange', 'Older versions of them'],
    ['muted', 'Other users'],
    ['quiet', 'Free'],
    ['ink', 'The page’s header, and where each row starts'],
  ]}
/>
