<script lang="ts">
  import * as Atlas from '@wyq/trace/Atlas';
  import * as Lookup from '#lib/chapters/Lookup.ts';
  import SourceDialog from '#lib/code/SourceDialog.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import SourceMap from '#lib/map/SourceMap.svelte';
  import * as Phases from '#lib/run/Phases.ts';
  import type { Run } from '#lib/run/Run.ts';
  import { Player } from './Player.svelte.ts';
  import Scrubber from './Scrubber.svelte';

  const { sourceLines }: { readonly sourceLines: number } = $props();

  const lab = getLab();
  const playSeconds = 9;
  const player = new Player(playSeconds);

  const presets = [
    Lookup.sql,
    'SELECT 1',
    'SELECT status, count(*) FROM orders GROUP BY status',
    "UPDATE orders SET status = 'returned' WHERE id = 42",
  ];

  let sql = $state(Lookup.sql);
  let run = $state.raw<Run>();
  let atlas = $state.raw<Atlas.Atlas>();
  let map = $state.raw<Awaited<ReturnType<typeof lab.map>>>();
  let isRunning = $state(false);
  let hasFailed = $state(false);
  let opened = $state.raw<{ readonly functionIndex: number; readonly line: number }>();

  const isReady = $derived(lab.engine._tag === 'Ready');

  const load = async (): Promise<void> => {
    try {
      const [loadedAtlas, loadedMap, runs] = await Promise.all([
        lab.atlas(),
        lab.map(),
        lab.recording('lookup'),
      ]);

      atlas = loadedAtlas;
      map = loadedMap;
      run = runs[0];
      player.play();
      lab.wake();
    } catch {
      hasFailed = true;
    }
  };

  const execute = async (query: string): Promise<void> => {
    sql = query;
    isRunning = true;
    player.pause();

    try {
      run = await lab.run(Lookup.session, query);
      player.clock = 0;
      player.play();
    } finally {
      isRunning = false;
    }
  };

  const start = () => {
    void load();
  };

  const phases = $derived(
    atlas === undefined || run === undefined ? [] : Phases.phasesOf(atlas, run)
  );

  const here = $derived.by(() => {
    if (run === undefined) return undefined;

    const { trace } = run;
    const event = Math.min(trace.eventCount - 1, Math.floor(player.clock * trace.eventCount));

    return trace.frames.functionIndex[trace.frameOf[event] ?? 0];
  });

  const progress = $derived(
    lab.engine._tag === 'Downloading' && lab.engine.total > 0
      ? Math.round((lab.engine.received / lab.engine.total) * 100)
      : 0
  );
</script>

<header
  {@attach start}
  class="flex min-h-svh flex-col"
>
  <div class="column-wide pt-8 pb-5 sm:pt-11">
    <h1
      class="text-[clamp(2.75rem,3.95vw,4.25rem)] leading-[0.95] font-extrabold tracking-[-0.025em]"
    >
      Watch your query run through Postgres
    </h1>
    <p class="text-body mt-4 max-w-[45rem]">
      Every mark below is a line of C in PostgreSQL 19, all {Format.count(sourceLines)} of them. The
      blue ones are the lines this query ran, lighting up in the order it reached them.
    </p>
    <form
      class="mt-5 flex max-w-[46rem] gap-2"
      onsubmit={(event) => {
        event.preventDefault();

        if (isReady && !isRunning) void execute(sql);
      }}
    >
      <textarea
        class="rounded-control border-ink bg-paper field-sizing-content min-h-12 min-w-0 grow resize-none border-2 px-4 pt-2.5 pb-2 font-mono leading-6 sm:text-[0.9375rem]"
        aria-label="SQL to run"
        rows="1"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        bind:value={sql}
        onkeydown={(press) => {
          if (press.key !== 'Enter' || press.shiftKey) return;

          press.preventDefault();
          press.currentTarget.form?.requestSubmit();
        }}
      ></textarea>
      <button
        class="rounded-control bg-ink text-paper hover:bg-muted disabled:bg-faint min-h-12 px-6 pt-1 text-[1.0625rem] font-bold disabled:cursor-default"
        disabled={!isReady || isRunning}
      >
        Run
      </button>
    </form>
    <div class="presets mt-3 flex items-baseline gap-x-5 gap-y-1 overflow-x-auto sm:flex-wrap">
      {#if isReady}
        {#each presets as preset (preset)}
          <button
            type="button"
            class={[
              'shrink-0 py-1 text-left font-mono text-[0.8125rem] underline decoration-quiet underline-offset-4 hover:text-ink hover:decoration-ink disabled:cursor-default',
              run?.sql === preset ? 'text-ink' : 'text-muted',
            ]}
            disabled={isRunning}
            onclick={() => void execute(preset)}
          >
            {preset}
          </button>
        {/each}
      {:else}
        <p
          class="text-label text-muted py-1"
          role="status"
        >
          {#if hasFailed}
            The source map could not load. Reload the page to try again.
          {:else if lab.engine._tag === 'Failed'}
            Postgres could not start in this browser, so this page shows recordings.
          {:else}
            Loading Postgres into this tab, {progress}%. Until then you are watching a recording.
          {/if}
        </p>
      {/if}
    </div>
  </div>

  <div class="relative mx-3 min-h-[24rem] grow">
    {#if atlas !== undefined && map !== undefined && run !== undefined}
      <SourceMap
        {atlas}
        data={map}
        runs={[run]}
        clock={player.clock}
        isPlaying={player.isPlaying}
        onOpen={(functionIndex, line) => {
          player.pause();
          opened = { functionIndex, line };
        }}
      />
    {/if}
  </div>

  <div class="column-wide min-h-32 pt-6 pb-4">
    {#if atlas !== undefined && run !== undefined}
      <Scrubber
        {phases}
        events={run.trace.eventCount}
        clock={player.clock}
        onSeek={player.seek}
      />
      <div class="tabular text-label mt-1 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1">
        <button
          type="button"
          class="rounded-control border-ink hover:bg-ground min-h-9 border-2 px-3.5 pt-0.5 font-bold"
          onclick={() => (player.isPlaying ? player.pause() : player.play())}
        >
          {player.isPlaying ? 'Pause' : player.clock < 1 ? 'Play' : 'Play again'}
        </button>
        {#if run.reply.error !== undefined && player.clock >= 1}
          <p class="text-orange-deep font-semibold">{run.reply.error.message}</p>
        {:else if player.clock < 1 && here !== undefined}
          <p class="min-w-0 truncate">
            <span class="font-mono text-[0.8125rem] font-bold">{Atlas.nameOf(atlas, here)}()</span>
            <span class="text-muted">{Atlas.pathOf(atlas, here)}</span>
          </p>
        {:else}
          <p>
            {Format.count(run.totals.calls)} calls to {Format.count(run.totals.functions)} functions
            in {Format.count(run.totals.files)} files, in {Format.duration(run.milliseconds)}
          </p>
        {/if}
      </div>
    {/if}
  </div>
</header>

{#if atlas !== undefined && run !== undefined}
  <SourceDialog
    {atlas}
    runs={[run]}
    functionIndex={opened?.functionIndex}
    line={opened?.line}
    onClose={() => (opened = undefined)}
  />
{/if}

<style>
  .presets {
    scrollbar-width: none;
  }
</style>
