<!-- @component A paged list of users to click through, and a field with everyone in the table that fills as they are shown. -->
<script lang="ts">
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import * as NextPage from './NextPage.ts';
  import { PageTurner } from './PageTurner.svelte.ts';
  import PeopleField from './PeopleField.svelte';
  import * as Visit from './Visit.ts';

  const lab = getLab();
  const facts = await lab.facts('pages', NextPage.Facts);
  const turner = new PageTurner(lab, facts);
  const { task, pageCount } = turner;

  const visit = $derived(turner.shown);
  const page = $derived(Math.max(1, visit.page));

  let field = $state<HTMLElement>();

  const alsoOn = (id: number): string => {
    const others = Visit.pagesOf(visit, id).filter((other) => other !== visit.page);

    return `${others.slice(0, 2).join(', ')}${others.length > 2 ? '…' : ''}`;
  };

  const goThroughAll = (): void => {
    turner.all();
    field?.scrollIntoView({ block: 'nearest' });
  };
</script>

<div class="rounded-sign border-ink overflow-hidden border-2">
  <div
    class="border-rule bg-ground flex flex-wrap items-center gap-2.5 border-b px-5 py-4 font-mono text-[0.9375rem] sm:px-7"
  >
    <span class="pt-0.5">SELECT id, name, country FROM users ORDER BY</span>
    <span class="flex gap-2.5">
      {#each ['country', 'country, id'] as const as order (order)}
        <Button
          isPressed={visit.order === order}
          onPress={() => turner.restart(order)}
        >
          <span class="text-[0.9375rem]">{order}</span>
        </Button>
      {/each}
    </span>
    <span class="tabular pt-0.5">
      LIMIT {NextPage.pageSize} OFFSET {(page - 1) * NextPage.pageSize}
    </span>
  </div>
  <div class="grid grid-cols-1 gap-8 p-5 sm:p-7 lg:grid-cols-2">
    <div>
      <table class="tabular w-full table-fixed text-left sm:text-[1.0625rem]">
        <thead class="text-label text-muted align-bottom">
          <tr>
            <th class="w-13 pb-1.5 pl-1.5 font-normal sm:w-16">id</th>
            <th class="pb-1.5 font-normal">name</th>
            <th class="w-36 pb-1.5 font-normal max-sm:hidden">country</th>
            <th class="w-20 pr-1.5 pb-1.5 text-right font-normal sm:w-28">also on page</th>
          </tr>
        </thead>
        <tbody>
          {#each { length: NextPage.pageSize }, index (index)}
            {const person = $derived(visit.rows[index])}
            {const others = $derived(person === undefined ? '' : alsoOn(person[0]))}
            <tr class={['border-rule h-9 border-t max-sm:h-13', others !== '' && 'bg-orange-wash']}>
              <td class="pt-0.5 pl-1.5">{person?.[0]}</td>
              <td class="truncate pt-0.5 leading-tight">
                {person?.[1]}
                <span class="text-label text-muted block sm:hidden">{person?.[2]}</span>
              </td>
              <td class="pt-0.5 max-sm:hidden">{person?.[2]}</td>
              <td class="text-label text-orange-deep pt-0.5 pr-1.5 text-right font-semibold">
                {others}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      <div class="mt-5 flex flex-wrap items-center gap-2.5">
        <Button
          isPrimary
          isDisabled={turner.isTurningAll || page >= pageCount}
          onPress={turner.next}
        >
          Next
        </Button>
        {#if turner.isTurningAll}
          <Button onPress={turner.stop}>Stop</Button>
        {:else if page < pageCount}
          <Button onPress={goThroughAll}>All {Format.count(pageCount)} pages</Button>
        {:else}
          <Button onPress={() => turner.restart(visit.order)}>Start over</Button>
        {/if}
      </div>
    </div>
    <div bind:this={field}>
      <p class="tabular mb-3 text-[1.0625rem] font-semibold">
        {Format.plural(visit.page, 'page', 'pages')},
        {Format.count(visit.page * NextPage.pageSize)} rows,
        <br class="sm:hidden" />
        {Format.count(Visit.peopleSeen(visit))} different people
      </p>
      <PeopleField
        people={facts.people}
        {visit}
      />
      <p class="text-label mt-2.5 flex flex-wrap gap-x-3 sm:gap-x-5">
        <span><span class="key bg-blue"></span>Seen once</span>
        <span><span class="key bg-orange"></span>Seen again</span>
        <span>
          <span class="key bg-quiet"></span>{visit.page === pageCount ? 'Never' : 'Not yet'}
        </span>
      </p>
      <Provenance
        isLive={visit.isLive}
        isRunning={task.isRunning && lab.engine._tag === 'Ready'}
        failure={task.failure}
      />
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
