<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import * as Lookup from '#lib/chapters/Lookup.ts';
  import SourceDialog from '#lib/code/SourceDialog.svelte';
  import type { MapData } from '#lib/data/AtlasFiles.ts';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import SourceMap from '#lib/map/SourceMap.svelte';
  import { holdAtTop } from '#lib/playground/HoldAtTop.ts';
  import * as Phases from '#lib/run/Phases.ts';
  import { Player } from './Player.svelte.ts';
  import QueryBox from './QueryBox.svelte';
  import Scrubber from './Scrubber.svelte';
  import { type Outcome, Shop } from './Shop.svelte.ts';
  import Status from './Status.svelte';

  interface Props {
    readonly sourceLines: number;
    /** How much there is to download before the map can be drawn. */
    readonly mapFileBytes: number;
  }

  const { sourceLines, mapFileBytes }: Props = $props();

  const lab = getLab();
  const playSeconds = 9;
  const player = new Player(playSeconds);

  const presets = [
    { name: 'Lookup', sql: Lookup.sql },
    { name: 'SELECT 1', sql: 'SELECT 1' },
    {
      name: 'Count',
      sql: 'SELECT status, count(*) FROM orders GROUP BY status',
    },
    { name: 'Update', sql: "UPDATE orders SET status = 'returned' WHERE id = 42" },
  ];

  let sql = $state(Lookup.sql);
  let outcome = $state.raw<Outcome>();
  let loaded = $state.raw<{ readonly atlas: Atlas.Atlas; readonly map: MapData }>();
  let hasFailed = $state(false);

  let opened = $state.raw<{
    readonly functionIndex: number;
    readonly line: number | undefined;
  }>();

  const show = (next: Outcome | undefined): void => {
    outcome = next;

    if (next === undefined) player.pause();
    else player.show();
  };

  const shop = new Shop(lab, show);

  const canRun = $derived(
    lab.engine._tag === 'Ready' && loaded !== undefined && !shop.task.isRunning
  );

  const load = async (): Promise<void> => {
    hasFailed = false;

    try {
      const [atlas, map, [run]] = await Promise.all([
        lab.atlas(),
        lab.map(),
        lab.recording('lookup'),
      ]);

      loaded = { atlas, map };

      if (run !== undefined) show({ run, stoppedAt: undefined, statements: 1 });

      lab.wake();
    } catch {
      hasFailed = true;
    }
  };

  const start = () => {
    void load();

    return player.pause;
  };

  const open = (functionIndex: number, line?: number): void => {
    player.pause();
    opened = { functionIndex, line };
  };

  // SYNC: the playground, #try, describes the tables in its only <details>.
  const describeTables = (click: MouseEvent): void => {
    const details = document.querySelector<HTMLDetailsElement>('#try details');

    if (details === null) return;

    click.preventDefault();
    details.open = true;
    details.style.scrollMarginTop = '2rem';
    holdAtTop(details);
  };

  const run = $derived(outcome?.run);

  const phases = $derived(
    loaded === undefined || run === undefined ? [] : Phases.phasesOf(loaded.atlas, run)
  );

  const functionNow = $derived.by(() => {
    if (run === undefined || player.clock >= 1) return undefined;

    const { eventCount, frameOf, frames } = run.trace;

    return frames.functionIndex[frameOf[Math.floor(player.clock * eventCount)] ?? 0];
  });

  const underlined = 'underline underline-offset-4 [word-spacing:0.12em]';
  const link = `${underlined} text-muted decoration-quiet enabled:hover:text-ink enabled:hover:decoration-ink`;
  const shownLink = `${underlined} text-ink decoration-ink`;
</script>

<header
  {@attach start}
  class="flex min-h-svh flex-col"
>
  <div class="column-wide pt-8 pb-4 sm:pt-11">
    <h1
      class="text-[clamp(2.75rem,3.95vw,4.25rem)] leading-[0.95] font-extrabold tracking-[-0.025em]"
    >
      Watch your query run through Postgres
    </h1>
    <p class="text-body mt-4 mb-5 max-w-[45rem]">
      These columns are the source code of the PostgreSQL 19 server, {Format.count(sourceLines)}
      lines of&nbsp;C. The parts this query ran turn blue, in the order it reached them.
    </p>
    <QueryBox
      bind:sql
      {canRun}
      isRunning={shop.task.isRunning}
      onRun={() => shop.run(sql)}
      onStop={lab.stop}
    />
    <div
      class="text-label mt-1 flex flex-wrap items-center gap-x-5 sm:mt-2 pointer-coarse:[&_button]:min-h-11"
    >
      {#each presets as preset (preset.name)}
        <button
          type="button"
          class={['py-1', run?.sql === preset.sql ? shownLink : link]}
          disabled={!canRun}
          onclick={() => {
            sql = preset.sql;
            shop.run(sql, { isFresh: true });
          }}
        >
          {preset.name}
        </button>
      {/each}
      <p class="text-muted py-1">
        There are two tables,
        <a
          class="decoration-quiet hover:text-ink hover:decoration-ink underline underline-offset-4"
          href="#try"
          onclick={describeTables}
        >
          users and orders
        </a>.
      </p>
      {#if shop.mayHaveChanged}
        <button
          type="button"
          class={['py-1', link]}
          disabled={!canRun}
          onclick={shop.startOver}
        >
          Start over with fresh tables
        </button>
      {/if}
    </div>
    <Status
      map={hasFailed ? 'Failed' : loaded === undefined ? 'Loading' : 'Ready'}
      {mapFileBytes}
      {outcome}
      isRunning={shop.task.isRunning}
      hasStartedOver={shop.hasStartedOver}
      failure={shop.task.failure}
      onRetry={() => void load()}
    />
  </div>

  <div class="relative mx-3 min-h-[30rem] grow sm:min-h-[24rem]">
    {#if loaded !== undefined}
      <SourceMap
        atlas={loaded.atlas}
        data={loaded.map}
        runs={run === undefined ? [] : [run]}
        clock={player.clock}
        isPlaying={player.isPlaying}
        onOpen={open}
      />
    {/if}
  </div>

  <div class="column-wide min-h-34 pt-6 pb-4">
    {#if loaded !== undefined && run !== undefined}
      <Scrubber
        {phases}
        events={run.trace.eventCount}
        clock={player.clock}
        onSeek={player.seek}
      />
      <div class="tabular text-label mt-1 flex min-h-11 items-center gap-x-4">
        <button
          type="button"
          class="rounded-control border-ink hover:bg-ground min-h-11 shrink-0 border-2 px-3.5 pt-0.5 font-bold"
          onclick={player.isPlaying ? player.pause : player.play}
        >
          {player.isPlaying ? 'Pause' : player.clock < 1 ? 'Play' : 'Play again'}
        </button>
        {#if functionNow === undefined}
          <p>
            {Format.plural(run.totals.calls, 'call', 'calls')} to
            {Format.plural(run.totals.functions, 'function', 'functions')} in
            {Format.plural(run.totals.files, 'file', 'files')}. It took
            {Format.duration(run.milliseconds)}.
          </p>
        {:else}
          <button
            type="button"
            class="group min-h-11 min-w-0 text-left font-mono text-[0.8125rem] sm:flex sm:items-center sm:gap-x-3"
            onclick={() => open(functionNow)}
          >
            <span
              class="decoration-quiet group-hover:decoration-ink block truncate font-bold underline underline-offset-4"
            >
              {Atlas.nameOf(loaded.atlas, functionNow)}()
            </span>
            <span class="text-muted block truncate">
              {Atlas.pathOf(loaded.atlas, functionNow)}
            </span>
          </button>
        {/if}
      </div>
    {/if}
  </div>
</header>

{#if loaded !== undefined}
  <SourceDialog
    atlas={loaded.atlas}
    runs={run === undefined ? [] : [run]}
    functionIndex={opened?.functionIndex}
    line={opened?.line}
    onClose={() => (opened = undefined)}
  />
{/if}
