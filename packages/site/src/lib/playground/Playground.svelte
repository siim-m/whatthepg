<!-- @component Two scripts of the visitor's own, run side by side and compared like those in the article. -->
<script lang="ts">
  import { onDestroy, tick, untrack } from 'svelte';
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import { watchReader } from '#lib/reading/Reader.ts';
  import { keepInPlace } from '#lib/reading/ReadersPlace.ts';
  import { Task } from '#lib/run/Task.svelte.ts';
  import * as AddressBar from './AddressBar.ts';
  import CopyLink from './CopyLink.svelte';
  import { type Preset, presetOf, presets } from './Presets.ts';
  import Results, { type View } from './Results.svelte';
  import Status from './Status.svelte';
  import * as Trial from './Trial.ts';

  interface Props {
    /** What the link that was opened holds, if there was one. */
    readonly link: Trial.Queries | 'Damaged' | undefined;
    /** Called before it scrolls to results that are out of sight. */
    readonly onReveal: () => void;
  }

  const { link, onReveal }: Props = $props();

  const lab = getLab();
  const task = new Task();
  const sides = ['a', 'b'] as const;
  const [firstPreset] = presets;

  type Story = Trial.Queries & { readonly story: string };

  let source = $state.raw<Story>(firstPreset);
  let queries = $state({ a: firstPreset.a, b: firstPreset.b });
  let trial = $state.raw<Trial.Trial>();

  let choice = $state.raw<{ readonly view: View; readonly madeFor: Trial.Trial | undefined }>({
    view: 'Map',
    madeFor: undefined,
  });

  let isLinkDamaged = $state(false);
  let bench = $state.raw<HTMLElement>();
  let results = $state.raw<HTMLElement>();
  const boxes = $state<Partial<Record<'a' | 'b', HTMLElement>>>({});

  const isEdited = $derived({
    a: trial !== undefined && trial.queries.a !== queries.a,
    b: trial !== undefined && trial.queries.b !== queries.b,
  });

  const hasStory = $derived(source.a === queries.a && source.b === queries.b);

  const hasUnseenError = $derived(
    choice.madeFor !== trial && trial?.pair.some(({ reply }) => reply.error !== undefined) === true
  );

  const view = $derived(hasUnseenError ? 'Rows' : choice.view);

  const canRun = $derived(lab.engine._tag !== 'Failed' || lab.engine.canRetry);

  const isOnScreen = (element: HTMLElement | undefined, least = 0): boolean => {
    const { top, bottom } = element?.getBoundingClientRect() ?? { top: 0, bottom: 0 };

    return bottom > 0 && top < innerHeight - least;
  };

  const signHeight = 160;

  const seeResults = (): void => {
    onReveal();
    results?.scrollIntoView();
  };

  const reveal = async (): Promise<void> => {
    await tick();

    if (isOnScreen(bench) && !isOnScreen(results, signHeight)) seeResults();
  };

  const runBoth = (): void => {
    const asked = { a: queries.a, b: queries.b };

    isLinkDamaged = false;

    if (lab.engine._tag === 'Failed') lab.tryAgain();
    else lab.wake();

    task.start(async (isStale) => {
      const reader = watchReader();

      try {
        const next = await Trial.run(lab, asked, isStale);

        if (next === undefined) return;

        trial = next;
      } catch (error) {
        trial = undefined;

        if (lab.engine._tag === 'Failed') return;

        throw error;
      }

      if (AddressBar.holdsQueries()) await AddressBar.write(asked);

      if (!reader.aborted) await reveal();
    });
  };

  const load = (story: Story): void => {
    source = story;
    queries = { a: story.a, b: story.b };
  };

  const choose = (preset: Preset): void => {
    load(preset);

    if (canRun) runBoth();
  };

  const followLink = () => {
    isLinkDamaged = link === 'Damaged';

    if (link === undefined || link === 'Damaged') return;

    const story = presetOf(link)?.story ?? 'These two queries came with the link you opened.';

    untrack(() => {
      load({ ...link, story });
      runBoth();
    });
  };

  const edit = (side: 'a' | 'b', text: string): void => {
    const box = boxes[side];

    if (box !== undefined) void keepInPlace(box, () => (queries[side] = text));
  };

  const editorRows = $derived(
    Math.min(14, Math.max(5, ...[queries.a, queries.b].map((sql) => sql.split('\n').length + 1)))
  );

  const submitOnEnter = (press: KeyboardEvent): void => {
    if (press.key !== 'Enter' || !(press.metaKey || press.ctrlKey)) return;

    press.preventDefault();

    if (canRun && !task.isRunning) runBoth();
  };

  onDestroy(task.cancel);
</script>

<div
  class="column-wide"
  bind:this={bench}
  {@attach followLink}
>
  {#if isLinkDamaged}
    <p
      class="text-orange-deep mb-4 text-[1.0625rem] font-semibold"
      role="status"
    >
      The link you opened is damaged, so its queries can’t be read.
    </p>
  {/if}
  <div class="flex flex-wrap gap-2">
    {#each presets as preset (preset.name)}
      <Button
        isPressed={queries.a === preset.a && queries.b === preset.b}
        onPress={() => choose(preset)}
      >
        {preset.name}
      </Button>
    {/each}
  </div>
  <div class="mt-4 grid max-w-[46rem] text-[1.0625rem] leading-relaxed *:col-start-1 *:row-start-1">
    <p
      class={[!hasStory && 'invisible max-md:hidden']}
      aria-hidden={!hasStory}
    >
      {source.story}
    </p>
    {#if !hasStory}
      <p>
        A pair of your own.
        <span class="pointer-coarse:hidden">Ctrl+Enter or Cmd+Enter runs it.</span>
      </p>
    {/if}
  </div>
  <div class="md:hidden">
    <Status
      {task}
      hasResults={trial !== undefined}
      isEdited={isEdited.a || isEdited.b}
      onRetry={runBoth}
      onSeeResults={seeResults}
    />
  </div>

  <div class="mt-2 grid gap-4 md:mt-5 md:grid-cols-2">
    {#each sides as side (side)}
      <label class="block min-w-0">
        <span
          class={[
            'inline-block rounded-t-control px-4 pt-1.5 pb-0.5 text-label font-bold',
            side === 'a' ? 'bg-blue text-paper' : 'bg-orange text-ink',
          ]}
        >
          <span class="sr-only">Query</span>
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
          bind:this={boxes[side]}
          bind:value={() => queries[side], (text) => edit(side, text)}
        ></textarea>
      </label>
    {/each}
  </div>

  <div class="mt-4 flex flex-wrap items-center gap-2.5">
    <Button
      isPrimary
      isDisabled={task.isRunning || !canRun}
      onPress={() => {
        // WARNING: iOS leaves its keyboard up when a button is pressed, over what the reader wants to see.
        if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur();

        runBoth();
      }}
    >
      Run both
    </Button>
    <Button
      isDisabled={!task.isRunning || lab.engine._tag !== 'Ready'}
      onPress={lab.stop}
    >
      Stop
    </Button>
    <CopyLink {queries} />
  </div>
  <p class="text-label text-muted mt-4 max-w-[46rem]">
    Each side starts from a fresh copy of the shop, and its last statement is recorded. If both of
    those only read, as most SELECTs do, each runs twice before that, to warm the caches. If either
    might do more, both run once, on a server that just started.
  </p>
  <div role="status">
    <Status
      {task}
      hasResults={trial !== undefined}
      isEdited={isEdited.a || isEdited.b}
      onRetry={runBoth}
    />
  </div>
</div>

{#if trial !== undefined}
  <div
    class="mt-10 scroll-mt-6"
    bind:this={results}
  >
    <Results
      {trial}
      {view}
      onView={(wanted) => (choice = { view: wanted, madeFor: trial })}
      {isEdited}
    />
  </div>
{/if}
