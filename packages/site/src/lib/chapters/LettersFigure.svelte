<!-- @component A thousand notes of one length, and the wall of pages it takes to hold them. -->
<script lang="ts">
  import Button from '#lib/controls/Button.svelte';
  import Slider from '#lib/controls/Slider.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import * as OneLetter from './OneLetter.ts';

  const lab = getLab();
  const facts = await lab.facts('letters', OneLetter.Facts);

  let length = $state(facts.lastWhole);
  let content = $state<OneLetter.Content>('repeated');
  let measured = $state.raw<OneLetter.Point>();
  let wait: ReturnType<typeof setTimeout> | undefined;
  let width = $state(0);
  let isRunning = $state(false);

  const settleAfter = 60;

  const nearest = $derived(
    facts.points
      .filter((point) => point.content === content)
      .reduce((best, point) =>
        Math.abs(point.length - length) < Math.abs(best.length - length) ? point : best
      )
  );

  const isLive = $derived(measured?.length === length && measured.content === content);
  const point = $derived(isLive && measured !== undefined ? measured : nearest);

  const show = (wantedLength: number, wantedContent: OneLetter.Content): void => {
    length = Math.max(1, Math.min(OneLetter.maxLength, wantedLength));
    content = wantedContent;
    clearTimeout(wait);

    if (lab.engine._tag !== 'Ready') return;

    isRunning = true;
    wait = setTimeout(async () => {
      const point = await OneLetter.measureAt(lab, wantedLength, wantedContent);

      measured = point;

      if (point.length === length && point.content === content) isRunning = false;
    }, settleAfter);
  };

  // SYNC: a row's header, its integer and its text's length take this many bytes before the first letter.
  const rowOverhead = 32;

  // SYNC: TOAST_TUPLE_THRESHOLD in Postgres' heaptoast.h, for 8 kB pages.
  const threshold = 2032;
  const rowBytes = $derived(length + rowOverhead);
  const isTooLong = $derived(rowBytes > threshold);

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
        const isSide = page >= point.pages;
        const rows = isSide ? 4 : Math.max(1, point.rowsPerPage);
        const rowHeight = tileHeight / rows;

        context.fillStyle = color(isSide ? 'orange-wash' : 'blue-wash');
        context.fillRect(x, y, tile, tileHeight);
        context.fillStyle = color(isSide ? 'orange' : 'blue');

        for (let row = 0; row < rows; row += 1) {
          context.fillRect(x, y + row * rowHeight, tile, Math.max(0.5, rowHeight * 0.72));
        }
      }
    });
  };
</script>

<div class="rounded-sign border-ink border-2 p-5 sm:p-7">
  <div class="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
    <p class="tabular text-[1.375rem] font-extrabold sm:text-[1.75rem]">
      {Format.plural(point.length, 'letter', 'letters')} in each note
    </p>
    <p class="tabular font-mono text-[1.0625rem] font-bold">
      {point.length + rowOverhead} &gt; {threshold} is {point.length + rowOverhead > threshold}
    </p>
  </div>
  <Slider
    label="Letters in each note"
    min={1}
    max={OneLetter.maxLength}
    value={length}
    text={Format.plural(length, 'letter', 'letters')}
    ink={isTooLong ? 'orange' : 'blue'}
    onSlide={(value) => show(value, content)}
  />
  <div class="mt-2 flex flex-wrap items-center gap-2.5">
    <Button onPress={() => show(length - 1, content)}>One less</Button>
    <Button
      isPrimary
      onPress={() => show(length + 1, content)}
    >
      One more letter
    </Button>
    <span class="grow"></span>
    <Button
      isPressed={content === 'repeated'}
      onPress={() => show(length, 'repeated')}
    >
      The letter x
    </Button>
    <Button
      isPressed={content === 'random'}
      onPress={() => show(length, 'random')}
    >
      Random letters
    </Button>
  </div>
  <p class="tabular mt-8 text-[1.0625rem] font-semibold">
    1,000 notes take {Format.plural(point.pages, 'page', 'pages')}{point.sidePages > 0
      ? `, and ${Format.count(point.sidePages)} more in a table on the side`
      : ''}
  </p>
  <div
    class="mt-3"
    role="img"
    aria-label="{point.pages} pages, {point.rowsPerPage} notes on each"
    bind:clientWidth={width}
  >
    <canvas
      {@attach wall}
      class="block w-full"
    ></canvas>
  </div>
  <Provenance
    {isLive}
    {isRunning}
  />
</div>
