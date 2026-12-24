<!-- @component A paged list of users to click through, and a field of everyoneByCountryAndId that fills as they are shown. -->
<script lang="ts">
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import * as NextPage from './NextPage.ts';

  const lab = getLab();
  const facts = await lab.facts('pages', NextPage.Facts);
  const pageCount = facts.users / NextPage.pageSize;

  const everyoneByCountryAndId = facts.countryAndId.pages.flat();

  let order = $state<NextPage.Order>('country');
  let page = $state(1);
  let rows = $state.raw(facts.country.shown[0] ?? []);
  let isLive = $state(false);
  let isTurning = $state(false);

  // WARNING: ten thousand people change hands in a few seconds, so one counter stands for all of them being reactive.
  const seenOn = new Map<number, Array<number>>();

  let turns = $state(0);

  const walk = $derived(order === 'country' ? facts.country : facts.countryAndId);

  const note = (ids: ReadonlyArray<number>, at: number): void => {
    for (const id of ids) {
      const known = seenOn.get(id);

      if (known === undefined) seenOn.set(id, [at]);
      else if (!known.includes(at)) known.push(at);
    }

    turns += 1;
  };

  const turnTo = async (next: number): Promise<void> => {
    const isReady = lab.engine._tag === 'Ready';
    const recorded = walk.shown[next - 1];

    if (!isReady && recorded === undefined) return;

    rows = isReady
      ? NextPage.rowsOf(
          await lab.run(NextPage.session, NextPage.sqlFor(next, order), { isRecorded: false })
        )
      : (recorded ?? []);
    isLive = isReady;
    page = next;
    note(
      rows.map(([id]) => Number(id)),
      next
    );
  };

  const restart = (wanted: NextPage.Order): void => {
    isTurning = false;
    order = wanted;
    seenOn.clear();
    void turnTo(1);
  };

  const secondsForAll = 5;

  const turnAll = async (): Promise<void> => {
    const [firstPage, startedAt] = [page, performance.now()];

    isTurning = true;

    while (isTurning && page < pageCount) {
      const now = await new Promise<number>(requestAnimationFrame);
      const turned = ((now - startedAt) / 1000 / secondsForAll) * pageCount;
      const target = Math.min(pageCount, firstPage + Math.ceil(Math.max(0, turned)));

      for (; page < target; page += 1) note(walk.pages[page] ?? [], page + 1);
    }

    isTurning = false;

    if (page === pageCount) {
      rows = [];
      await turnTo(pageCount);
    }
  };

  note(facts.country.pages[0] ?? [], 1);

  const earlierPages = $derived.by(() => {
    void turns;

    return (id: number): ReadonlyArray<number> =>
      (seenOn.get(id) ?? []).filter((candidate) => candidate !== page);
  });

  const people = $derived(turns === 0 ? 0 : seenOn.size);

  const columns = 125;
  const cell = 8;

  const field = (canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d');
    const style = getComputedStyle(document.documentElement);

    const inks = ['quiet', 'blue', 'orange'].map((name) =>
      style.getPropertyValue(`--color-${name}`)
    );

    canvas.width = columns * cell;
    canvas.height = Math.ceil(everyoneByCountryAndId.length / columns) * cell;

    $effect(() => {
      if (context === null || turns === 0) return;

      context.clearRect(0, 0, canvas.width, canvas.height);

      for (const [at, id] of everyoneByCountryAndId.entries()) {
        const times = seenOn.get(id)?.length ?? 0;

        context.fillStyle = inks[Math.min(2, times)] ?? '';
        context.fillRect(
          (at % columns) * cell + 1,
          Math.floor(at / columns) * cell + 1,
          cell - 2,
          cell - 2
        );
      }
    });
  };
</script>

<div class="rounded-sign border-ink overflow-hidden border-2">
  <div class="border-rule bg-ground flex flex-wrap items-center gap-2.5 border-b px-5 py-4 sm:px-7">
    <span class="pt-0.5 font-mono text-[0.9375rem]">ORDER BY</span>
    {#each ['country', 'country, id'] as const as wanted (wanted)}
      <Button
        isPressed={order === wanted}
        onPress={() => restart(wanted)}
      >
        <span class="font-mono text-[0.9375rem]">{wanted}</span>
      </Button>
    {/each}
    <span class="tabular pt-0.5 font-mono text-[0.9375rem]">
      LIMIT 10 OFFSET {(page - 1) * NextPage.pageSize}
    </span>
  </div>
  <div class="grid gap-8 p-5 sm:p-7 lg:grid-cols-[1fr_1fr]">
    <div>
      <table class="w-full text-left text-[1.0625rem]">
        <thead class="text-label text-muted">
          <tr>
            <th class="w-16 pb-1.5 font-normal">id</th>
            <th class="pb-1.5 font-normal">name</th>
            <th class="pb-1.5 font-normal max-sm:hidden">country</th>
            <th class="pb-1.5 font-normal"><span class="sr-only">Seen before</span></th>
          </tr>
        </thead>
        <tbody>
          {#each rows as [id, name, country] (id)}
            {const before = $derived(earlierPages(Number(id)))}
            <tr class={['border-t border-rule', before.length > 0 && 'bg-orange-wash']}>
              <td class="tabular h-9 pt-0.5 pl-1.5">{id}</td>
              <td class="pt-0.5">{name}</td>
              <td class="pt-0.5 max-sm:hidden">{country}</td>
              <td class="text-label text-orange-deep pt-0.5 pr-1.5 text-right font-semibold">
                {before.length === 0
                  ? ''
                  : `on page ${before.slice(0, 3).join(', ')}${before.length > 3 ? '…' : ''}`}
              </td>
            </tr>
          {:else}
            <tr class="border-rule border-t">
              <td
                colspan="4"
                class="text-label text-muted h-90"
              >
                Page {Format.count(page)} of {Format.count(pageCount)}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      <div class="mt-5 flex flex-wrap items-center gap-2.5">
        <Button
          isPrimary
          isDisabled={isTurning || page >= pageCount}
          onPress={() => void turnTo(page + 1)}
        >
          Next page
        </Button>
        {#if isTurning}
          <Button onPress={() => (isTurning = false)}>Stop</Button>
        {:else if page < pageCount}
          <Button onPress={() => void turnAll()}>All {Format.count(pageCount)} pages</Button>
        {:else}
          <Button onPress={() => restart(order)}>Start over</Button>
        {/if}
      </div>
    </div>
    <div>
      <p class="tabular text-[1.0625rem] font-semibold">
        {Format.plural(page, 'page', 'pages')}, {Format.count(page * NextPage.pageSize)} rows,
        {Format.count(people)} different people
      </p>
      <div
        class="mt-3"
        role="img"
        aria-label="Everyone in the table, marked as shown once, shown again or not shown"
      >
        <canvas
          {@attach field}
          class="block w-full"
        ></canvas>
      </div>
      <p class="text-label mt-2.5 flex flex-wrap gap-x-5">
        <span><span class="key bg-blue"></span>Shown once</span>
        <span><span class="key bg-orange"></span>Shown again</span>
        <span>
          <span class="key bg-quiet"></span>{page === pageCount ? 'Never shown' : 'Not yet'}
        </span>
      </p>
      <Provenance {isLive} />
    </div>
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
