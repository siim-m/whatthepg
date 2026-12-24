<!-- @component Two queries of the visitor's own, run side by side and compared like those in the article. -->
<script lang="ts">
  import { replaceState } from '$app/navigation';
  import type * as Atlas from '@wyq/trace/Atlas';
  import SourceDialog from '#lib/code/SourceDialog.svelte';
  import Button from '#lib/controls/Button.svelte';
  import type { MapData } from '#lib/data/AtlasFiles.ts';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import ForkSign from '#lib/figures/ForkSign.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import TimeMachine from '#lib/journey/TimeMachine.svelte';
  import SourceMap from '#lib/map/SourceMap.svelte';
  import * as Run from '#lib/run/Run.ts';
  import * as Script from '#lib/run/Script.ts';
  import ForkList from './ForkList.svelte';
  import Offers from './Offers.svelte';
  import PlanTree from './PlanTree.svelte';
  import { type Preset, presets } from './Presets.ts';
  import Rows from './Rows.svelte';
  import { fromHash, toHash } from './Shared.ts';

  const lab = getLab();

  const views = ['Map', 'Where they part', 'Plans', 'Step through', 'Rows'] as const;

  type View = (typeof views)[number];

  type Side = 'a' | 'b';

  const shared = fromHash(location.hash);
  const [firstPreset] = presets;

  let queries = $state<Record<Side, string>>({
    a: shared?.a ?? firstPreset?.a ?? '',
    b: shared?.b ?? firstPreset?.b ?? '',
  });

  let story = $state(shared === undefined ? (firstPreset?.story ?? '') : '');
  let view = $state<View>('Map');
  let stepped = $state<Side>('a');
  let isRunning = $state(false);
  let hasCopied = $state(false);
  let failure = $state<string>();
  let event = $state(0);
  let opened = $state.raw<{ readonly functionIndex: number; readonly line: number }>();

  let done = $state.raw<{
    readonly atlas: Atlas.Atlas;
    readonly map: MapData;
    readonly pair: readonly [a: Run.Run, b: Run.Run];
  }>();

  const sessions = {
    a: { name: 'playground-a', setup: [] },
    b: { name: 'playground-b', setup: [] },
  };

  const recordBoth = async (): Promise<readonly [Run.Run, Run.Run] | undefined> => {
    const a = await lab.split(sessions.a, queries.a);
    const b = await lab.split(sessions.b, queries.b);
    const isWarm = [a, b].every((statements) => statements.at(-1)?.isRepeatable === true);

    await lab.reset(sessions.a);
    await lab.reset(sessions.b);

    const outcomes = [
      await Script.perform(lab, sessions.a, a, isWarm),
      await Script.perform(lab, sessions.b, b, isWarm),
    ] as const;

    return outcomes[0] === undefined || outcomes[1] === undefined
      ? undefined
      : [outcomes[0].run, outcomes[1].run];
  };

  const runBoth = async (): Promise<void> => {
    isRunning = true;
    failure = undefined;

    try {
      const [atlas, map] = await Promise.all([lab.atlas(), lab.map()]);
      const pair = await recordBoth();

      if (pair === undefined) return;

      const [a, b] = pair;

      done = { atlas, map, pair };
      event = 0;
      replaceState(toHash(queries), {});

      if (a.reply.error !== undefined || b.reply.error !== undefined) view = 'Rows';
      else if (view === 'Rows') view = 'Map';
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    } finally {
      isRunning = false;
    }
  };

  const choose = (preset: Preset): void => {
    queries = { a: preset.a, b: preset.b };
    story = preset.story;

    if (lab.engine._tag === 'Ready') void runBoth();
  };

  const copyLink = async (): Promise<void> => {
    replaceState(toHash(queries), {});
    await navigator.clipboard.writeText(location.href);
    hasCopied = true;
    setTimeout(() => (hasCopied = false), 1600);
  };

  const factsOf = (run: Run.Run): ReadonlyArray<string> =>
    run.reply.error === undefined
      ? [
          Format.duration(run.milliseconds),
          Format.plural(Run.pages(run), 'page', 'pages'),
          `${Format.roughly(run.totals.calls)} calls`,
        ]
      : ['Failed'];

  const progress = $derived(
    lab.engine._tag === 'Downloading' && lab.engine.total > 0
      ? Math.round((lab.engine.received / lab.engine.total) * 100)
      : 0
  );

  const steppedRun = $derived(done?.pair[stepped === 'a' ? 0 : 1]);

  const editorRows = $derived(
    Math.min(14, Math.max(5, ...[queries.a, queries.b].map((sql) => sql.split('\n').length + 1)))
  );

  const submitOnEnter = (press: KeyboardEvent): void => {
    if (press.key === 'Enter' && (press.metaKey || press.ctrlKey) && lab.engine._tag === 'Ready') {
      press.preventDefault();
      void runBoth();
    }
  };

  const begin = () => {
    if (shared !== undefined) lab.wake();
  };
</script>

<div
  class="column-wide"
  {@attach begin}
>
  <div class="flex flex-wrap gap-2">
    {#each presets as preset (preset.name)}
      <Button
        isPressed={queries.a === preset.a && queries.b === preset.b}
        isDisabled={isRunning}
        onPress={() => choose(preset)}
      >
        {preset.name}
      </Button>
    {/each}
  </div>
  {#if story !== ''}<p class="mt-4 max-w-[46rem] text-[1.0625rem] leading-relaxed">{story}</p>{/if}

  <div class="mt-5 grid gap-4 md:grid-cols-2">
    {#each ['a', 'b'] as const as side (side)}
      <label class="block">
        <span
          class={[
            'inline-block rounded-t-control px-4 pt-1.5 pb-0.5 text-label font-bold',
            side === 'a' ? 'bg-blue text-paper' : 'bg-orange text-ink',
          ]}
        >
          {side === 'a' ? 'A' : 'B'}
        </span>
        <textarea
          class={[
            'block w-full resize-y rounded-control rounded-tl-none border-2 bg-paper px-4 py-3 font-mono leading-relaxed sm:text-[0.875rem]',
            side === 'a' ? 'border-blue' : 'border-orange',
          ]}
          rows={editorRows}
          spellcheck="false"
          autocapitalize="off"
          autocomplete="off"
          onkeydown={submitOnEnter}
          oninput={() => (story = '')}
          bind:value={queries[side]}
        ></textarea>
      </label>
    {/each}
  </div>

  <div class="mt-4 flex flex-wrap items-center gap-2.5">
    {#if lab.engine._tag === 'Ready'}
      <Button
        isPrimary
        isDisabled={isRunning}
        onPress={() => void runBoth()}
      >
        {isRunning ? 'Running' : 'Run both'}
      </Button>
    {:else if lab.engine._tag === 'Failed'}
      <p class="text-label font-semibold">Postgres could not start here. {lab.engine.reason}</p>
    {:else}
      <Button
        isPrimary
        isDisabled={lab.engine._tag === 'Downloading'}
        onPress={lab.wake}
      >
        {lab.engine._tag === 'Downloading' ? `Loading Postgres, ${progress}%` : 'Load Postgres'}
      </Button>
    {/if}
    <Button onPress={() => void copyLink()}>{hasCopied ? 'Copied' : 'Copy link'}</Button>
    <p class="text-label text-muted">
      Each side starts from a fresh copy of the shop. If you write several statements, the last one
      is recorded.
    </p>
  </div>
  {#if failure !== undefined}
    <p class="text-orange-deep mt-4 text-[1.0625rem] font-semibold">{failure}</p>
  {/if}
</div>

{#if done !== undefined}
  {const { atlas, map, pair } = $derived(done)}
  <div class="column-wide mt-10">
    <ForkSign
      a={{ title: 'A', facts: factsOf(pair[0]) }}
      b={{ title: 'B', facts: factsOf(pair[1]) }}
    />
    <div
      class="mt-8 flex flex-wrap gap-2"
      role="group"
      aria-label="What to look at"
    >
      {#each views as candidate (candidate)}
        <Button
          isPressed={view === candidate}
          onPress={() => (view = candidate)}
        >
          {candidate}
        </Button>
      {/each}
    </div>
  </div>
  <div class="mt-6">
    {#if view === 'Map'}
      <div class="relative mx-3 h-[34rem] sm:h-[36rem]">
        <SourceMap
          {atlas}
          data={map}
          runs={pair}
          clock={1}
          onOpen={(functionIndex, line) => (opened = { functionIndex, line })}
        />
      </div>
    {:else if view === 'Where they part'}
      <div class="column-wide">
        <svelte:boundary>
          <ForkList
            {atlas}
            {pair}
          />
          {#snippet pending()}<div class="min-h-[36rem]"></div>{/snippet}
        </svelte:boundary>
      </div>
    {:else if view === 'Plans'}
      <div class="column-wide grid gap-x-12 gap-y-10 lg:grid-cols-2">
        {#each pair as run, index (index)}
          <div class={['border-t-8 pt-3', index === 0 ? 'border-blue' : 'border-orange']}>
            <ul>
              {#each run.plans as plan, at (at)}
                <PlanTree node={plan} />
              {:else}
                <li class="text-[1.0625rem]">This statement has no plan.</li>
              {/each}
            </ul>
            <h3 class="mt-8 mb-2 text-[1.0625rem] font-bold">What the planner was offered</h3>
            <Offers
              {atlas}
              {run}
            />
          </div>
        {/each}
      </div>
    {:else if view === 'Step through'}
      <div class="column-wide">
        <div class="mb-4 flex gap-2">
          {#each ['a', 'b'] as const as side (side)}
            <Button
              isPressed={stepped === side}
              onPress={() => {
                stepped = side;
                event = 0;
              }}
            >
              {side === 'a' ? 'Run A' : 'Run B'}
            </Button>
          {/each}
        </div>
        {#if steppedRun !== undefined}
          <TimeMachine
            {atlas}
            run={steppedRun}
            {event}
            onMove={(at) => (event = at)}
          />
        {/if}
      </div>
    {:else}
      <div class="column-wide grid gap-x-12 gap-y-10 lg:grid-cols-2">
        {#each pair as run, index (index)}
          <div class={['min-w-0 border-t-8 pt-4', index === 0 ? 'border-blue' : 'border-orange']}>
            <Rows {run} />
          </div>
        {/each}
      </div>
    {/if}
  </div>
  <SourceDialog
    {atlas}
    runs={pair}
    functionIndex={opened?.functionIndex}
    line={opened?.line}
    onClose={() => (opened = undefined)}
  />
{/if}
