<script lang="ts">
  import { page } from '$app/state';
  import * as Schema from 'effect/Schema';
  import { onDestroy, onMount, tick, untrack, type Snippet } from 'svelte';
  import type { Verification } from '#lib/debugger/Verification.ts';
  import { getGuide } from '#lib/guide/Guide.ts';
  import Masthead from '#lib/guide/Masthead.svelte';
  import OtherStory from '#lib/guide/OtherStory.svelte';
  import type { Experiment, Lesson } from './Experiment.svelte.ts';
  import Inspector from './Inspector.svelte';
  import Panel from './Panel.svelte';
  import Story from './Story.svelte';
  import Workspace from './Workspace.svelte';

  const {
    name,
    verification,
    children,
  }: {
    readonly name: Lesson | 'home';
    readonly verification: Verification;
    readonly children?: Snippet<[Experiment]>;
  } = $props();

  let ready = $state(false);

  onMount(() => {
    ready = true;
  });

  const guide = getGuide();
  const demo = untrack(() => guide.get(name));

  onDestroy(() => {
    demo.panel = undefined;

    if (demo.busy) demo.stop();
  });

  $effect(() => {
    const state = page.state;

    const position =
      'opened' in state &&
      state.opened === performance.timeOrigin &&
      'lesson' in state &&
      Schema.is(Schema.Int)(state.lesson)
        ? state.lesson
        : 0;

    untrack(() => demo.restore(position));
  });

  const front = $derived(name === 'home' && demo.step === 'question' && !demo.inspection);
  const writing = $derived(demo.step === 'sql');
  const exploring = $derived(demo.step === 'try' || writing);
  let container = $state.raw<HTMLDivElement>();
  let old = untrack(() => demo.step);
  let inspecting = false;
  let before = 0;

  $effect(() => {
    const step = demo.step;
    const inside = !!demo.inspection;

    if (old === step && inside === inspecting) return;
    const returning = inspecting && !inside && old === step;

    if (inside) before = window.scrollY;
    old = step;
    inspecting = inside;
    void tick().then(() => {
      const heading = container?.querySelector('h1');

      if (heading instanceof HTMLElement) heading.focus({ preventScroll: true });
      window.scrollTo({ top: returning ? before : 0, behavior: 'instant' });
    });
  });

  const hotkey = (e: KeyboardEvent) => {
    if (
      e.key === 'Escape' &&
      demo.inspection &&
      !demo.panel &&
      !document.querySelector('.expanded,.find')
    ) {
      demo.back();
    }
  };
</script>

<svelte:window onkeydown={hotkey} />
<div
  class={['studio', 'lesson', !!demo.inspection && 'inspecting']}
  data-ready={ready ? '' : undefined}
  bind:this={container}
>
  <Masthead
    {front}
    demo={front ? undefined : demo}
    returning={'fromExample' in page.state && !!page.state.fromExample}
  />

  {#if demo.inspection}
    <Inspector
      {demo}
      inspection={demo.inspection}
    />
  {:else if children && front}
    {@render children(demo)}
  {:else if exploring}
    <Workspace
      {demo}
      {writing}
    />
  {:else if name === 'lookup' || name === 'pages'}
    <OtherStory {demo} />
  {:else}
    <Story {demo} />
  {/if}

  {#if demo.panel}
    <Panel
      {demo}
      {verification}
      topic={demo.panel}
    />
  {/if}
</div>
