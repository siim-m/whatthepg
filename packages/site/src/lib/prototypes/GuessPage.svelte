<!-- @component One question at a time: guess, see what happens, and go as deep as you like. -->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import type * as LimitCliff from '#lib/chapters/LimitCliff.ts';
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import Sql from '#lib/figures/Sql.svelte';
  import Bars from './Bars.svelte';
  import { Measured, whenIdle } from './Measured.svelte.ts';
  import Origin from './Origin.svelte';
  import type { Story } from './Stories.ts';
  import StoryLine from './StoryLine.svelte';
  import TwoFields from './TwoFields.svelte';

  interface Props {
    readonly stories: readonly [Story, ...ReadonlyArray<Story>];
    readonly limit: LimitCliff.Facts;
  }

  const { stories, limit }: Props = $props();

  const lab = getLab();
  const measured = new Measured(lab);

  let at = $state(0);
  let guesses = $state.raw<ReadonlyMap<string, 0 | 1>>(new Map());
  let isCodeOpen = $state(false);
  let heading = $state.raw<HTMLElement>();
  let verdict = $state.raw<HTMLElement>();

  const story = $derived(stories[at] ?? stories[0]);
  const guess = $derived(guesses.get(story.id));
  const isDone = $derived(at >= stories.length);
  const rightOnes = $derived(stories.filter(({ id, right }) => guesses.get(id) === right).length);

  onMount(() => whenIdle(lab.wake));

  const pick = async (choice: 0 | 1): Promise<void> => {
    guesses = new Map([...guesses, [story.id, choice]]);
    measured.run(story);
    await tick();
    verdict?.focus({ preventScroll: true });
    verdict?.scrollIntoView({ block: 'nearest' });
  };

  const goTo = async (index: number): Promise<void> => {
    at = index;
    isCodeOpen = false;
    await tick();
    scrollTo({ top: 0, behavior: 'instant' });
    heading?.focus({ preventScroll: true });
  };
</script>

<div class="mx-auto w-[min(100%-2.5rem,46rem)] pt-6 pb-20 sm:pt-10">
  <nav
    class="flex gap-1.5"
    aria-label="Questions"
  >
    {#each stories as { id, title }, index (id)}
      <button
        type="button"
        class="group flex min-h-11 grow items-center"
        aria-label="Question {index + 1}{guesses.has(id) ? `, ${title}` : ''}"
        aria-current={index === at ? 'step' : undefined}
        onclick={() => void goTo(index)}
      >
        <span
          class={[
            'h-2 w-full rounded-full',
            index === at
              ? 'bg-ink'
              : guesses.has(id)
                ? 'bg-faint group-hover:bg-muted'
                : 'bg-rule group-hover:bg-faint',
          ]}
        ></span>
      </button>
    {/each}
  </nav>

  {#if isDone}
    <h1
      bind:this={heading}
      tabindex="-1"
      class="mt-8 text-[clamp(2.25rem,6vw,3.5rem)] leading-[1.03] font-extrabold tracking-[-0.025em] outline-none"
    >
      You guessed {rightOnes} of {stories.length}
    </h1>
    <p class="text-body mt-4">
      Each answer came down to one line in 1.3 million lines of C. You can read how Postgres gets
      there, or bring two queries of your own and see where they part.
    </p>
    <div class="mt-8 flex flex-wrap gap-3">
      <a
        class="rounded-control border-ink bg-ink text-paper hover:bg-muted flex min-h-11 items-center border-2 px-5 pt-0.5 text-[1.0625rem] font-bold"
        href="./#try"
        data-sveltekit-reload
      >
        Compare two queries
      </a>
      <a
        class="rounded-control border-ink hover:bg-ground flex min-h-11 items-center border-2 px-5 pt-0.5 text-[1.0625rem] font-bold"
        href="./"
        data-sveltekit-reload
      >
        Read the full article
      </a>
    </div>
  {:else}
    {#if at === 0}
      <p class="text-label text-muted mt-3">
        Eight small changes to a query, and what Postgres makes of them. A real Postgres runs in
        this tab and checks each answer.
      </p>
    {/if}
    <p class="text-body mt-6">{story.setting}</p>
    {#if story.query !== undefined}
      <p
        class="bg-ground rounded-control mt-4 px-4 pt-3 pb-2.5 font-mono text-[0.9375rem] leading-relaxed wrap-anywhere"
      >
        <Sql text={story.query} />
      </p>
    {/if}
    <h1
      bind:this={heading}
      tabindex="-1"
      class="mt-6 text-[clamp(2rem,6vw,3.25rem)] leading-[1.05] font-extrabold tracking-[-0.025em] outline-none"
    >
      {story.question}
    </h1>

    <div class="mt-7 grid gap-3 sm:grid-cols-2">
      {#each story.choices as choice, index (choice)}
        {const isRight = $derived(index === story.right)}
        <button
          type="button"
          class={[
            'rounded-sign min-h-24 border-2 px-5 pt-3 pb-2 text-left text-[1.375rem] leading-tight font-extrabold',
            guess === undefined && 'border-ink hover:bg-ink hover:text-paper',
            guess !== undefined && isRight && 'border-ink bg-ink text-paper',
            guess !== undefined && !isRight && 'border-quiet text-dim',
          ]}
          disabled={guess !== undefined}
          onclick={() => void pick(index === 0 ? 0 : 1)}
        >
          {choice}
          {#if guess === index}
            <span class="text-label block font-normal">Your guess</span>
          {/if}
        </button>
      {/each}
    </div>

    {#if guess !== undefined}
      {#key story.id}
        <section
          bind:this={verdict}
          tabindex="-1"
          class="scroll-mb-6 pt-9 outline-none"
          aria-label="Answer"
        >
          <h2 class="text-[1.75rem] leading-tight font-extrabold">
            {story.verdict(measured.readingsOf(story))}
          </h2>
          <div class="mt-5">
            <p class="text-label text-muted mb-2">{story.measure}</p>
            <Bars readings={measured.readingsOf(story)} />
            <Origin
              {measured}
              {story}
            />
          </div>

          {#if story.id === 'limit'}<TwoFields facts={limit} />{/if}
          <div class="text-body mt-6 space-y-4">
            {#each story.why as reason (reason)}
              <p>{reason}</p>
            {/each}
            <p class="border-ink border-l-4 pl-4 font-semibold">{story.advice}</p>
          </div>

          <div class="mt-8 flex flex-wrap gap-3">
            <Button
              isPrimary
              onPress={() => void goTo(at + 1)}
            >
              {at === stories.length - 1 ? 'See how you did' : 'Next question'}
            </Button>
            <Button onPress={() => (isCodeOpen = !isCodeOpen)}>
              {isCodeOpen ? 'Hide' : 'Show'} the line of C
            </Button>
          </div>
          {#if isCodeOpen}
            <div class="mt-6">
              <p class="mb-3 text-[1.0625rem] leading-relaxed">{story.line.says}</p>
              <StoryLine {story} />
            </div>
          {/if}
        </section>
      {/key}
    {/if}
  {/if}
</div>
