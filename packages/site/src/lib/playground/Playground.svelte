<!-- @component Two scripts of the visitor's own, run side by side and compared like those in the article. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { onDestroy, tick, untrack } from 'svelte';
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import { Task } from '#lib/run/Task.svelte.ts';
  import { type Preset, presetOf, presets } from './Presets.ts';
  import Results, { type View } from './Results.svelte';
  import * as Shared from './Shared.ts';
  import Status from './Status.svelte';
  import * as Trial from './Trial.ts';

  interface Props {
    /** What the link that was opened holds, if there was one. */
    readonly link: Trial.Queries | 'Damaged' | undefined;
  }

  const { link }: Props = $props();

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
  let copied = $state<'Copy link' | 'Copied' | 'It’s in the address bar'>('Copy link');
  let bench = $state.raw<HTMLElement>();
  let results = $state.raw<HTMLElement>();

  const isEdited = $derived({
    a: trial !== undefined && trial.queries.a !== queries.a,
    b: trial !== undefined && trial.queries.b !== queries.b,
  });

  const hasStory = $derived(source.a === queries.a && source.b === queries.b);

  const hasUnseenError = $derived(
    choice.madeFor !== trial && trial?.pair.some(({ reply }) => reply.error !== undefined) === true
  );

  const view = $derived(hasUnseenError ? 'Rows' : choice.view);

  const runBoth = (onDone: () => void = () => undefined): void => {
    const asked = { a: queries.a, b: queries.b };

    isLinkDamaged = false;
    lab.wake();
    task.start(async (isStale) => {
      try {
        const next = await Trial.run(lab, asked, isStale);

        if (next === undefined) return;

        trial = next;
      } catch (error) {
        trial = undefined;
        throw error;
      }

      if (Shared.isShared(location.hash)) await writeAddress(asked);

      onDone();
    });
  };

  const writeAddress = (wanted: Trial.Queries): Promise<void> =>
    goto(Shared.toHash(wanted), { shallow: true, replace: true });

  const isOnScreen = (element: HTMLElement | undefined, least = 0): boolean => {
    const { top, bottom } = element?.getBoundingClientRect() ?? { top: 0, bottom: 0 };

    return bottom > 0 && top < innerHeight - least;
  };

  const signHeight = 160;

  const reveal = async (): Promise<void> => {
    await tick();

    if (isOnScreen(bench) && !isOnScreen(results, signHeight)) results?.scrollIntoView();
  };

  const load = (story: Story): void => {
    source = story;
    queries = { a: story.a, b: story.b };
  };

  const choose = (preset: Preset): void => {
    load(preset);
    runBoth(() => void reveal());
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

  const copyLink = async (): Promise<void> => {
    const hash = Shared.toHash(queries);

    try {
      await navigator.clipboard.writeText(new URL(hash, location.href).href);
      copied = 'Copied';
    } catch {
      copied = 'It’s in the address bar';
    }

    await writeAddress(queries);
    setTimeout(() => (copied = 'Copy link'), 1600);
  };

  const editorRows = $derived(
    Math.min(14, Math.max(5, ...[queries.a, queries.b].map((sql) => sql.split('\n').length + 1)))
  );

  const submitOnEnter = (press: KeyboardEvent): void => {
    if (press.key !== 'Enter' || !(press.metaKey || press.ctrlKey)) return;

    press.preventDefault();

    if (!task.isRunning) runBoth();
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
  <div class="mt-4 grid max-w-[46rem] text-[1.0625rem] leading-relaxed">
    <p
      class={['col-start-1 row-start-1', !hasStory && 'invisible']}
      aria-hidden={!hasStory}
    >
      {source.story}
    </p>
    {#if !hasStory}
      <p class="col-start-1 row-start-1 max-md:hidden">
        A pair of your own. Ctrl+Enter or Cmd+Enter runs it.
      </p>
    {/if}
  </div>
  <div
    class="md:hidden"
    aria-hidden="true"
  >
    {#if task.isRunning || task.failure !== undefined}
      <Status
        {task}
        hasResults={false}
        isEdited={false}
      />
    {:else}
      <div class="mt-3 min-h-6"></div>
    {/if}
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
          bind:value={queries[side]}
        ></textarea>
      </label>
    {/each}
  </div>

  {#if lab.engine._tag === 'Failed'}
    <p class="text-orange-deep mt-4 text-[1.0625rem] font-semibold">
      Postgres could not start in this browser ({lab.engine.reason}).
    </p>
  {:else}
    <div class="mt-4 flex flex-wrap items-center gap-2.5">
      <Button
        isPrimary
        isDisabled={task.isRunning}
        onPress={() => runBoth()}
      >
        Run both
      </Button>
      <Button
        isDisabled={!task.isRunning || lab.engine._tag !== 'Ready'}
        onPress={lab.stop}
      >
        Stop
      </Button>
      <Button onPress={() => void copyLink()}>{copied}</Button>
    </div>
    <p class="text-label text-muted mt-4 max-w-[46rem]">
      Each side starts from a fresh copy of the shop, and its last statement is recorded. A SELECT
      runs twice before that, to warm the caches. If either side writes, both run once, on a server
      that just started.
    </p>
    <Status
      {task}
      hasResults={trial !== undefined}
      isEdited={isEdited.a || isEdited.b}
    />
  {/if}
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
