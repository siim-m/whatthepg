<!-- @component One real 8 kB page, byte for byte, while a user on it is updated and read. -->
<script lang="ts">
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import * as RawPage from './RawPage.ts';
  import * as TrashDay from './TrashDay.ts';

  const lab = getLab();
  const facts = await lab.facts('trash', TrashDay.Facts);

  const startingUpdates = 18;

  const recordedAt = (kind: TrashDay.Step['kind'], updates: number): TrashDay.Step | undefined =>
    facts.steps.find((step) => step.kind === kind && step.updates === updates);

  let step = $state.raw(recordedAt('Update', startingUpdates) ?? facts.steps[0]);
  let isLive = $state(false);
  let isBusy = $state(false);
  let width = $state(0);

  const page = $derived(RawPage.read(RawPage.fromHex(step?.page ?? ''), TrashDay.user));

  const bringServerToThisPoint = async (): Promise<void> => {
    if (isLive) return;

    await lab.reset(TrashDay.session);

    for (let update = 0; update < (step?.updates ?? 0); update += 1) {
      await lab.run(TrashDay.session, TrashDay.updateSql, { isRecorded: false });
    }

    isLive = true;
  };

  const act = async (kind: 'Update' | 'Select'): Promise<void> => {
    const updates = (step?.updates ?? 0) + (kind === 'Update' ? 1 : 0);

    if (lab.engine._tag !== 'Ready') {
      step = recordedAt(kind, updates) ?? step;

      return;
    }

    isBusy = true;

    try {
      await bringServerToThisPoint();

      const run = await lab.run(
        TrashDay.session,
        kind === 'Update' ? TrashDay.updateSql : TrashDay.selectSql
      );

      const effect = kind === 'Select' ? TrashDay.effectOf(await lab.atlas(), run) : {};

      step = { kind, updates, page: await TrashDay.readPage(lab, facts.block), ...effect };
    } finally {
      isBusy = false;
    }
  };

  const restart = async (): Promise<void> => {
    if (isLive) await lab.reset(TrashDay.session);

    isLive = false;
    step = recordedAt('Update', startingUpdates) ?? step;
  };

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

  const isLast = $derived(
    !isLive &&
      lab.engine._tag !== 'Ready' &&
      recordedAt('Update', (step?.updates ?? 0) + 1) === undefined
  );
</script>

<div class="rounded-sign border-ink overflow-hidden border-2">
  <div class="border-rule bg-ground flex flex-wrap items-center gap-2.5 border-b px-5 py-4 sm:px-7">
    <Button
      isDisabled={isBusy || isLast}
      onPress={() => void act('Update')}
    >
      <span class="font-mono text-[0.9375rem]">UPDATE</span>
    </Button>
    <Button
      isPrimary
      isDisabled={isBusy || step?.kind === 'Start'}
      onPress={() => void act('Select')}
    >
      <span class="font-mono text-[0.9375rem]">SELECT</span>
    </Button>
    <Button
      isDisabled={isBusy}
      onPress={() => void restart()}
    >
      Start over
    </Button>
    <p class="tabular ml-auto pt-0.5 text-[1.0625rem]">
      {Format.plural(step?.updates ?? 0, 'update', 'updates')} so far
    </p>
  </div>
  <div class="px-5 py-5 sm:px-7">
    <dl class="tabular flex flex-wrap gap-x-10 gap-y-2 text-[1.0625rem]">
      <div>
        <dt class="inline">Old versions of user {Format.count(TrashDay.user)} on the page:</dt>
        <dd class="inline font-bold">{page.oldVersions}</dd>
      </div>
      <div>
        <dt class="inline">Free space:</dt>
        <dd class="inline font-bold">{Format.count(page.freeBytes)} bytes</dd>
      </div>
      {#if step?.versions !== undefined}
        <div>
          <dt class="inline">The SELECT looked at:</dt>
          <dd class="inline font-bold">{Format.plural(step.versions, 'version', 'versions')}</dd>
        </div>
      {/if}
    </dl>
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
    <Provenance
      {isLive}
      isRunning={isBusy}
    />
  </div>
</div>

<style>
  .key {
    display: inline-block;
    width: 0.6875rem;
    height: 0.6875rem;
    margin-right: 0.4375rem;
  }
</style>
