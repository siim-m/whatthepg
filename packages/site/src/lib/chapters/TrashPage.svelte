<!-- @component The bytes of a page, coloured by what each belongs to. -->
<script lang="ts">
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
    const context = canvas.getContext('2d');

    $effect(() => {
      if (context === null || width === 0) return;

      const style = getComputedStyle(document.documentElement);
      const color = (name: string): string => style.getPropertyValue(`--color-${name}`);
      const scale = devicePixelRatio;
      const columns = width < narrow ? 64 : 128;
      const cellWidth = width / columns;
      const cellHeight = cellWidth * 1.55;
      const rows = Math.ceil(page.bytes.length / columns);

      canvas.width = width * scale;
      canvas.height = rows * cellHeight * scale;
      canvas.style.height = `${rows * cellHeight}px`;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, rows * cellHeight);
      context.font = `600 ${cellWidth * 1.62}px ${style.getPropertyValue('--font-mono')}`;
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
    class="block w-full"
  ></canvas>
</div>
<p class="text-label mt-3 flex flex-wrap gap-x-5">
  <span><span class="key bg-blue"></span>The user as they are now</span>
  <span><span class="key bg-orange"></span>Older versions of them</span>
  <span><span class="key bg-muted"></span>Other users</span>
  <span><span class="key bg-quiet"></span>Free</span>
</p>

<style>
  .key {
    display: inline-block;
    width: 0.6875rem;
    height: 0.6875rem;
    margin-right: 0.4375rem;
  }
</style>
