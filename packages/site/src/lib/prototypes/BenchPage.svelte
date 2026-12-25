<!-- @component A tool first: two queries, what came of them, and four depths to look at that from. -->
<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import type * as LimitCliff from '#lib/chapters/LimitCliff.ts';
  import SourceDialog from '#lib/code/SourceDialog.svelte';
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import DecidingLine from '#lib/figures/DecidingLine.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import SourceMap from '#lib/map/SourceMap.svelte';
  import ForkList from '#lib/playground/ForkList.svelte';
  import Plans from '#lib/playground/Plans.svelte';
  import Rows from '#lib/playground/Rows.svelte';
  import Status from '#lib/playground/Status.svelte';
  import * as Trial from '#lib/playground/Trial.ts';
  import type { Pair } from '#lib/run/Decide.ts';
  import * as Run from '#lib/run/Run.ts';
  import { Task } from '#lib/run/Task.svelte.ts';
  import Bars from './Bars.svelte';
  import { type Case, casesOf, difference, nameOf } from './Cases.ts';
  import { whenIdle } from './Measured.svelte.ts';
  import { type Readings, type Story, timesAsLong } from './Stories.ts';
  import TwoFields from './TwoFields.svelte';

  interface Props {
    readonly stories: readonly [Story, ...ReadonlyArray<Story>];
    readonly limit: LimitCliff.Facts;
  }

  const { stories, limit }: Props = $props();

  const lab = getLab();
  const task = new Task();
  const cases = $derived(casesOf(stories));
  const depths = ['Result', 'Why', 'Line of C', 'Map'] as const;
  const sides = ['a', 'b'] as const;

  type Shown = Omit<Trial.Trial, 'stops'> & {
    readonly isLive: boolean;
    readonly stops: Trial.Trial['stops'];
  };

  let picked = $state.raw<Case>(untrack(() => cases[0]));
  let queries = $state({ a: untrack(() => cases[0].a), b: untrack(() => cases[0].b) });
  let isEditing = $state(false);
  let isForkListOpen = $state(false);
  let depth = $state<(typeof depths)[number]>('Result');
  let shown = $state.raw<Shown>();
  let opened = $state.raw<{ readonly functionIndex: number; readonly line: number }>();

  const isCase = $derived(queries.a === picked.a && queries.b === picked.b);

  const isEdited = $derived(
    shown !== undefined && (shown.queries.a !== queries.a || shown.queries.b !== queries.b)
  );

  const hasRecording = $derived(
    shown !== undefined &&
      shown.stops.every((stop) => stop === undefined) &&
      shown.pair.every(({ trace }) => trace.eventCount > 0)
  );

  const limitOf = (sql: string): number | undefined => {
    const [, digits] = /\bLIMIT (\d+)\s*;?\s*$/u.exec(sql) ?? [];

    return digits === undefined ? undefined : Number(digits);
  };

  const names = $derived.by((): readonly [a: string, b: string] => {
    const { a, b } = shown?.queries ?? { a: '', b: '' };

    return [nameOf(a, b) ?? 'A', nameOf(b, a) ?? 'B'];
  });

  const readings = $derived.by((): Readings | undefined => {
    if (shown === undefined) return undefined;

    const readingOf = (label: string, run: Run.Run): Readings[0] => ({
      label,
      value: run.milliseconds,
      text: `${Format.duration(run.milliseconds)}, ${Format.plural(Run.pages(run), 'page', 'pages')} read`,
    });

    return [
      readingOf(names[0] === 'A' ? 'A' : `A, ${names[0]}`, shown.pair[0]),
      readingOf(names[1] === 'B' ? 'B' : `B, ${names[1]}`, shown.pair[1]),
    ];
  });

  const hasSameRows = $derived(
    shown !== undefined &&
      JSON.stringify(Run.rows(shown.pair[0])) === JSON.stringify(Run.rows(shown.pair[1]))
  );

  const summary = $derived.by((): string => {
    if (shown === undefined) return '';

    if (shown.pair.some(({ reply }) => reply.error !== undefined)) return 'One of them failed.';

    if (isCase && !isEdited && picked.story !== undefined && readings !== undefined) {
      return picked.story.verdict(readings);
    }

    const [a, b] = shown.pair.map(({ milliseconds }) => ({ value: milliseconds }));

    if (a === undefined || b === undefined) return '';

    // WARNING: the same query can take a few milliseconds more on one server than on the other.
    const notable = 2;
    const noise = 10;
    const isSlower = b.value > a.value;
    const [quick, slow] = isSlower ? [a, b] : [b, a];

    if (slow.value >= quick.value * notable && slow.value - quick.value > noise) {
      return `${names[isSlower ? 1 : 0]} takes ${timesAsLong([quick, slow])} times as long.`;
    }

    const [pagesOfA = 0, pagesOfB = 0] = shown.pair.map(Run.pages);
    const [few, many] = [Math.min(pagesOfA, pagesOfB), Math.max(pagesOfA, pagesOfB)];

    return many < few * notable
      ? 'Both take about as long.'
      : `Both take about as long, but ${names[pagesOfB > pagesOfA ? 1 : 0]} reads ${Format.count(many)} pages instead of ${Format.count(few)}.`;
  });

  const showRecorded = (wanted: Case): void => {
    const { story } = wanted;

    if (story === undefined) return;

    task.start(async (isStale) => {
      const [atlas, map, [a, b]] = await Promise.all([
        lab.atlas(),
        lab.map(),
        lab.recording(story.recording),
      ]);

      if (isStale() || a === undefined || b === undefined) return;

      const pair: Pair = [a, b];

      shown = {
        queries: { a: wanted.a, b: wanted.b },
        atlas,
        map,
        pair,
        stops: [undefined, undefined],
        isLive: false,
      };
    });
  };

  const run = (): void => {
    const asked = { a: queries.a, b: queries.b };

    if (lab.engine._tag === 'Failed') lab.tryAgain();
    else lab.wake();

    task.start(async (isStale) => {
      const trial = await Trial.run(lab, asked, isStale);

      if (trial !== undefined) shown = { ...trial, isLive: true };
    });
  };

  const pick = (wanted: Case): void => {
    picked = wanted;
    queries = { a: wanted.a, b: wanted.b };
    isEditing = false;
    depth = 'Result';
    shown = undefined;

    if (wanted.story === undefined) run();
    else showRecorded(wanted);
  };

  const step = (side: 'a' | 'b', by: number): void => {
    const now = limitOf(queries[side]) ?? 0;

    queries[side] = queries[side].replace(/\bLIMIT \d+/u, `LIMIT ${Math.max(1, now + by)}`);
    run();
  };

  onMount(() => {
    showRecorded(picked);

    return whenIdle(lab.wake);
  });

  onDestroy(task.cancel);
</script>

<div class="bench">
  <aside>
    <h1 class="text-[1.625rem] leading-tight font-extrabold">Two queries, one small difference</h1>
    <p class="text-label text-muted mt-2">
      A real Postgres runs both in this tab and shows where they part.
    </p>
    <label class="mt-4 block lg:hidden">
      <span class="text-label mb-1 block font-bold">Pair</span>
      <select
        class="rounded-control border-ink bg-paper min-h-12 w-full border-2 px-3 text-[1.0625rem]"
        value={picked.name}
        onchange={(event) => {
          const wanted = cases.find(({ name }) => name === event.currentTarget.value);

          if (wanted !== undefined) pick(wanted);
        }}
      >
        {#each cases as { name } (name)}<option value={name}>{name}</option>{/each}
      </select>
    </label>
    <ol class="mt-5 max-lg:hidden">
      {#each cases as candidate (candidate.name)}
        <li>
          <button
            type="button"
            class={[
              'rounded-control min-h-10 w-full px-3 pt-1.5 pb-1 text-left leading-snug',
              candidate.name === picked.name ? 'bg-ink text-paper font-bold' : 'hover:bg-ground',
            ]}
            aria-pressed={candidate.name === picked.name}
            onclick={() => pick(candidate)}
          >
            {candidate.name}
          </button>
        </li>
      {/each}
    </ol>
  </aside>

  <div class="min-w-0">
    <p class="max-w-[46rem] text-[1.0625rem] leading-relaxed">
      {isCase ? picked.intro : 'A pair of your own.'}
    </p>

    <div class="mt-4 grid gap-3 md:grid-cols-2">
      {#each sides as side (side)}
        {const other = $derived(side === 'a' ? 'b' : 'a')}
        {const limitNow = $derived(limitOf(queries[side]))}
        <div
          class={[
            'rounded-control min-w-0 border-2',
            side === 'a' ? 'border-blue' : 'border-orange',
          ]}
        >
          <div
            class={[
              'flex min-h-11 items-center justify-between px-3 font-bold',
              side === 'a' ? 'bg-blue text-paper' : 'bg-orange text-ink',
            ]}
          >
            <span class="pt-0.5">{side.toUpperCase()}</span>
            {#if limitNow !== undefined && !isEditing}
              <span class="flex items-center">
                <button
                  type="button"
                  class="size-11 text-[1.5rem] leading-none"
                  aria-label="Lower the limit of {side.toUpperCase()}"
                  disabled={limitNow <= 1}
                  onclick={() => step(side, -1)}
                >
                  −
                </button>
                <span class="tabular pt-0.5">LIMIT {limitNow}</span>
                <button
                  type="button"
                  class="size-11 text-[1.5rem] leading-none"
                  aria-label="Raise the limit of {side.toUpperCase()}"
                  onclick={() => step(side, 1)}
                >
                  +
                </button>
              </span>
            {/if}
          </div>
          {#if isEditing}
            <textarea
              class="bg-paper block w-full resize-y px-3 py-2.5 font-mono leading-relaxed sm:text-[0.875rem]"
              rows={Math.min(12, Math.max(4, queries[side].split('\n').length + 2))}
              aria-label="Query {side.toUpperCase()}"
              spellcheck="false"
              autocapitalize="off"
              autocomplete="off"
              bind:value={queries[side]}
              onkeydown={(press) => {
                if (press.key !== 'Enter' || !(press.metaKey || press.ctrlKey)) return;

                press.preventDefault();
                run();
              }}
            ></textarea>
          {:else}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <pre
              class="max-h-44 overflow-auto px-3 py-2.5 font-mono text-[0.875rem] leading-relaxed wrap-anywhere whitespace-pre-wrap"
              role="region"
              aria-label="Query {side.toUpperCase()}"
              tabindex="0"
            >{#each difference(queries[side], queries[other]) as piece, index (index)}{#if piece.isDifferent}<mark
                    class={['text-ink font-bold', side === 'a' ? 'bg-blue-wash' : 'bg-orange-wash']}
                    >{piece.text}</mark
                  >{:else}{piece.text}{/if}{/each}</pre>
          {/if}
        </div>
      {/each}
    </div>

    <div class="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2">
      <Button
        isPrimary
        isDisabled={task.isRunning}
        onPress={run}
      >
        Run both
      </Button>
      <Button
        isPressed={isEditing}
        onPress={() => (isEditing = !isEditing)}
      >
        Edit
      </Button>
      {#if task.isRunning && lab.engine._tag === 'Ready'}
        <Button onPress={lab.stop}>Stop</Button>
      {/if}
      <div
        class="*:mt-0! *:min-h-0!"
        role="status"
      >
        {#if shown?.isLive === false && !task.isRunning && task.failure === undefined}
          <p class="text-label text-muted">Recorded when this page was built.</p>
        {:else}
          <Status
            {task}
            hasResults={shown !== undefined}
            {isEdited}
            onRetry={run}
          />
        {/if}
      </div>
    </div>

    <div
      class="border-ink mt-6 flex border-b-2"
      role="group"
      aria-label="How deep to look"
    >
      {#each depths as candidate (candidate)}
        <button
          type="button"
          class={[
            'min-h-11 rounded-t-control px-3 pt-0.5 text-[1.0625rem] font-bold whitespace-nowrap sm:px-5',
            candidate === depth ? 'bg-ink text-paper' : 'text-muted hover:bg-ground hover:text-ink',
          ]}
          aria-pressed={candidate === depth}
          onclick={() => (depth = candidate)}
        >
          {candidate}
        </button>
      {/each}
    </div>

    <div class="min-h-[24rem] pt-6">
      {#if shown === undefined || readings === undefined}
        <p class="text-muted text-[1.0625rem]">
          {task.isRunning ? 'The result appears here.' : 'Run both to see what they do.'}
        </p>
      {:else if depth === 'Result'}
        {#if hasRecording}
          <h2 class="mb-5 text-[1.75rem] leading-tight font-extrabold">{summary}</h2>
          <Bars {readings} />
          <p class="text-muted mt-4">
            {hasSameRows ? 'Both return the same rows.' : 'They return different rows.'}
          </p>
          <details class="mt-2">
            <summary class="min-h-11 pt-2.5 font-bold">Show the rows</summary>
            {@render both(rows)}
          </details>
        {:else}
          {@render both(rows)}
        {/if}
      {:else if !hasRecording}
        <p class="text-[1.0625rem]">
          One of the queries failed, so there is no run to look into. The error is under Result.
        </p>
      {:else if depth === 'Why'}
        {#if isCase && picked.story !== undefined}
          <div class="text-body max-w-[44rem] space-y-4">
            {#if picked.story.id === 'limit'}<TwoFields facts={limit} />{/if}
            {#each picked.story.why as reason (reason)}
              <p>{reason}</p>
            {/each}
            <p class="border-ink border-l-4 pl-4 font-semibold">{picked.story.advice}</p>
          </div>
          <details class="mt-6">
            <summary class="min-h-11 pt-2.5 font-bold">Show both plans</summary>
            {@render both(plans)}
          </details>
        {:else}
          {@render both(plans)}
        {/if}
      {:else if depth === 'Line of C'}
        {#if isCase && picked.story !== undefined}
          <p class="mb-5 max-w-[46rem] text-[1.0625rem] leading-relaxed">
            {picked.story.line.says}
          </p>
        {/if}
        {#if isCase && picked.story !== undefined}
          {#key shown}
            <svelte:boundary>
              <DecidingLine
                pair={shown.pair}
                {...picked.story.line}
                labels={picked.story.labels}
              />
              {#snippet pending()}<div class="min-h-[24rem]"></div>{/snippet}
              {#snippet failed(_, reset)}{@render failedCode(reset)}{/snippet}
            </svelte:boundary>
          {/key}
          <details
            class="mt-4"
            bind:open={isForkListOpen}
          >
            <summary class="min-h-11 pt-2.5 font-bold">
              Show the other places where they part
            </summary>
            {#if isForkListOpen}{@render forks(shown)}{/if}
          </details>
        {:else}
          {@render forks(shown)}
        {/if}
      {:else}
        <p class="mb-4 max-w-[46rem] text-[1.0625rem] leading-relaxed">
          All of Postgres’ source code. Blue lines ran for A, orange for B and dark ones for both.
          Pick one to read it.
        </p>
        <div class="relative h-[32rem]">
          <SourceMap
            atlas={shown.atlas}
            data={shown.map}
            runs={shown.pair}
            clock={1}
            onOpen={(functionIndex, line) => (opened = { functionIndex, line })}
          />
        </div>
      {/if}
    </div>
  </div>
</div>

{#if shown !== undefined}
  <SourceDialog
    atlas={shown.atlas}
    runs={shown.pair}
    functionIndex={opened?.functionIndex}
    line={opened?.line}
    onClose={() => (opened = undefined)}
  />
{/if}

{#snippet both(content: typeof rows)}
  {#if shown !== undefined}
    <div class="grid gap-x-8 gap-y-6 md:grid-cols-2">
      {#each shown.pair as run, index (index)}
        <section class={['min-w-0 border-t-4 pt-2', index === 0 ? 'border-blue' : 'border-orange']}>
          <h3 class="font-extrabold">{index === 0 ? 'A' : 'B'}</h3>
          {@render content(run)}
        </section>
      {/each}
    </div>
  {/if}
{/snippet}

{#snippet forks(trial: Shown)}
  <svelte:boundary>
    <ForkList
      atlas={trial.atlas}
      pair={trial.pair}
      opensAt={isCase ? picked.fork : undefined}
    />
    {#snippet pending()}<div class="min-h-[24rem]"></div>{/snippet}
    {#snippet failed(_, reset)}{@render failedCode(reset)}{/snippet}
  </svelte:boundary>
{/snippet}

{#snippet failedCode(reset: () => void)}
  <p>
    The code could not load.
    <button
      type="button"
      class="min-h-11 font-bold underline underline-offset-4"
      onclick={reset}
    >
      Try again
    </button>
  </p>
{/snippet}

{#snippet rows(result: Run.Run)}<Rows run={result} />{/snippet}

{#snippet plans(result: Run.Run)}
  {#if shown !== undefined}
    <Plans
      atlas={shown.atlas}
      run={result}
    />
  {/if}
{/snippet}

<style>
  .bench {
    display: grid;
    gap: 1.5rem;
    margin-inline: auto;
    padding-block: 1.5rem 3rem;
    width: min(100% - 2.5rem, 84rem);
  }

  @media (width >= 64rem) {
    .bench {
      grid-template-columns: 17rem minmax(0, 1fr);
      gap: 3rem;
      padding-block: 2rem;
    }

    aside {
      position: sticky;
      top: 2rem;
      align-self: start;
    }
  }
</style>
