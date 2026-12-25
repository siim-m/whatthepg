<!-- @component One query told from start to end with a picture that follows, and the other seven folded up below. -->
<script lang="ts">
  import type { Check } from '@wyq/engine/verify/LineCounts';
  import type { Replay } from '@wyq/engine/verify/Statements';
  import { onMount } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import AboutSection from '#lib/about/AboutSection.svelte';
  import AlreadyChapter from '#lib/chapters/AlreadyChapter.svelte';
  import BreedingChapter from '#lib/chapters/BreedingChapter.svelte';
  import DecimalChapter from '#lib/chapters/DecimalChapter.svelte';
  import LettersChapter from '#lib/chapters/LettersChapter.svelte';
  import * as LimitCliff from '#lib/chapters/LimitCliff.ts';
  import LimitFigure from '#lib/chapters/LimitFigure.svelte';
  import PagesChapter from '#lib/chapters/PagesChapter.svelte';
  import PairMap from '#lib/chapters/PairMap.svelte';
  import SixthChapter from '#lib/chapters/SixthChapter.svelte';
  import type { Summary } from '#lib/chapters/Summary.ts';
  import TrashChapter from '#lib/chapters/TrashChapter.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Nearby from '#lib/figures/Nearby.svelte';
  import Sql from '#lib/figures/Sql.svelte';
  import { followInnerLinks } from '#lib/hero/InnerLinks.ts';
  import PlaygroundSection from '#lib/playground/PlaygroundSection.svelte';
  import Bars from './Bars.svelte';
  import Fold from './Fold.svelte';
  import { Measured, whenIdle } from './Measured.svelte.ts';
  import OrdersField, { type Scene } from './OrdersField.svelte';
  import Origin from './Origin.svelte';
  import type { Story } from './Stories.ts';
  import StoryLine from './StoryLine.svelte';
  import TryFix from './TryFix.svelte';

  interface Props {
    readonly stories: readonly [Story, ...ReadonlyArray<Story>];
    readonly summary: Summary;
    readonly check: Check;
    readonly replay: Replay;
  }

  const { stories, summary, check, replay }: Props = $props();

  const lab = getLab();
  const measured = new Measured(lab);

  const { limit: facts } = $derived(summary);
  const [story, ...others] = $derived(stories);
  const slow = $derived(facts.points[facts.lastSlow - 1]);
  const fast = $derived(facts.points[facts.lastSlow]);

  const expected = $derived(
    Math.round((facts.lastSlow * facts.orders) / facts.matches / 100) * 100
  );

  const scenes = ['Shop', 'Sort', 'Walk', 'Belief'] as const;

  const isNarrow = new MediaQuery('width < 40rem', true);

  let scene = $state<Scene>('Shop');

  onMount(() => {
    const stopFollowing = followInnerLinks();
    const stopWaiting = whenIdle(lab.wake);

    return () => {
      stopFollowing();
      stopWaiting();
    };
  });

  const whenRead = (wanted: Scene) => (step: HTMLElement) => {
    // WARNING: on phones the picture covers the top half, so a step counts once it is in the lower part of the screen.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting === true) scene = wanted;
      },
      {
        rootMargin: matchMedia('(width < 64rem)').matches
          ? '-78% 0px -21% 0px'
          : '-50% 0px -49% 0px',
      }
    );

    observer.observe(step);

    return () => observer.disconnect();
  };
</script>

<header class="column pt-12 pb-10 sm:pt-20">
  <h1 class="text-[clamp(2.5rem,7vw,4.25rem)] leading-[1.02] font-extrabold tracking-[-0.03em]">
    Ask Postgres for one row more, and it answers
    {Math.round((slow?.milliseconds ?? 0) / (fast?.milliseconds ?? 1))} times faster
  </h1>
  <p class="text-body mt-6">
    This page has a real Postgres in it. Run the same query with two different limits, and then
    follow it to the line of code that makes the difference.
  </p>
  <div class="mt-8">
    <p class="mb-4 font-mono text-[0.9375rem]"><Sql text={LimitCliff.sql} /></p>
    <Bars readings={measured.readingsOf(story)} />
    <Origin
      {measured}
      {story}
    />
  </div>
</header>

<section class="follow">
  <div class="stage">
    <OrdersField
      {facts}
      {scene}
      aspect={isNarrow.current ? 1.3 : 1.7}
    />
    <p class="text-label text-muted mt-2">
      {#if scene === 'Belief'}
        What Postgres expects, with the orders you want spread evenly
      {:else if scene === 'Shop'}
        {Format.count(facts.orders)} orders, the oldest at the top left
      {:else}
        {Format.count((scene === 'Sort' ? fast : slow)?.rowsRead ?? 0)} orders read, shown 30 times
        slower
      {/if}
    </p>
  </div>
  <div class="steps">
    {#each scenes as step (step)}
      <div
        class={['step', scene === step && 'is-on']}
        {@attach whenRead(step)}
      >
        {#if step === 'Shop'}
          <h2>Every dot is an order</h2>
          <p>
            This shop has {Format.count(facts.orders)} of them. The dark dots at the very end are
            the {Format.count(facts.matches)} placed since 8 September. You want a few of those,
            sorted by id.
          </p>
        {:else if step === 'Sort'}
          <h2>Ask for {facts.lastSlow + 1}</h2>
          <p>
            Postgres uses an index to go straight to the dark dots. It reads all
            {Format.count(facts.matches)}, <span class="a">sorts them</span> and gives you the first
            {facts.lastSlow + 1}. That takes {Format.duration(fast?.milliseconds ?? 0)}.
          </p>
        {:else if step === 'Walk'}
          <h2>Ask for {facts.lastSlow}</h2>
          <p>
            Now it starts at the oldest order and
            <span class="b">walks through all of them</span> until it has {facts.lastSlow}. The
            first {Format.count(facts.firstMatch - 1)} are too old. That takes
            {Format.duration(slow?.milliseconds ?? 0)}.
          </p>
        {:else}
          <h2>Why would it do that?</h2>
          <p>
            Postgres doesn’t try both ways. It estimates what each will cost and takes the cheaper
            one. For the walk it assumed that the dark dots are spread evenly, like this. Then it
            would have {facts.lastSlow} after about {Format.count(expected)} orders and could stop.
          </p>
        {/if}
      </div>
    {/each}
  </div>
</section>

<section class="pt-20 sm:pt-28">
  <div class="column text-body">
    <h2 class="heading">The two prices cross</h2>
    <p class="mt-4">
      The more rows you ask for, the longer the walk should take. The sort costs about the same for
      any number. Drag the limit to see which one wins.
    </p>
  </div>
  <div class="column-wide mt-7"><LimitFigure {facts} /></div>
</section>

<section class="pt-20 sm:pt-28">
  <div class="column text-body">
    <h2 class="heading">One line of C decides</h2>
    <p class="mt-4">
      <code class="font-mono text-[0.88em]">path1</code> is the walk and
      <code class="font-mono text-[0.88em]">path2</code> is the sort. Dark lines ran, grey ones
      didn’t. The numbers in color are the prices that Postgres compared.
    </p>
  </div>
  <div class="column-wide mt-7">
    <Nearby height={{ phone: 37, tablet: 29, desktop: 29 }}><StoryLine {story} /></Nearby>
  </div>
</section>

<section class="pt-20 sm:pt-28">
  <div class="column text-body">
    <h2 class="heading">What you can do about it</h2>
    <p class="mt-4">
      Watch out when you filter on one column, sort by another and add a small
      <code class="font-mono text-[0.88em]">LIMIT</code>. To rule the walk out, write
      <code class="font-mono text-[0.88em]">ORDER BY id + 0</code>. The rows stay the same, and
      Postgres can no longer use the order of the ids, so it has to sort.
    </p>
    <div class="mt-6"><TryFix {facts} /></div>
  </div>
</section>

<section class="pt-20 sm:pt-28">
  <div class="column text-body">
    <h2 class="heading">Where all of this happened</h2>
    <p class="mt-4">
      These columns are Postgres’ whole source code, {Format.roughly(summary.sourceLines)} lines.
      <span class="a">Blue</span> ran only for LIMIT {facts.lastSlow + 1},
      <span class="b">orange</span> only for LIMIT {facts.lastSlow}, and dark lines ran for both.
    </p>
  </div>
  <div class="mt-7">
    <Nearby height={{ phone: 34, tablet: 36, desktop: 36 }}><PairMap name="limit" /></Nearby>
  </div>
</section>

<section class="column pt-24 sm:pt-32">
  <h2 class="heading">Seven more like it</h2>
  <p class="text-body mt-4">Each one opens to its own figures and code.</p>
</section>
<div class="mt-7">
  {#each others as { id, title, verdict, readings } (id)}
    <Fold
      {id}
      {title}
      summary={verdict(readings)}
    >
      {#if id === 'decimal'}
        <DecimalChapter facts={summary.lookup} />
      {:else if id === 'pages'}
        <PagesChapter facts={summary.pages} />
      {:else if id === 'sixth'}
        <SixthChapter facts={summary.sixth} />
      {:else if id === 'already'}
        <AlreadyChapter facts={summary.already} />
      {:else if id === 'letters'}
        <LettersChapter facts={summary.letters} />
      {:else if id === 'trash'}
        <TrashChapter facts={summary.trash} />
      {:else}
        <BreedingChapter facts={summary.breeding} />
      {/if}
    </Fold>
  {/each}
</div>
<PlaygroundSection />
<div class="pt-24">
  <Fold
    id="about"
    title="How this works, and how to check it"
    summary="An unchanged Postgres 19, compiled for the browser, that keeps a log of what it runs"
  >
    <AboutSection
      {check}
      {replay}
      sites={summary.sites}
    />
  </Fold>
</div>

<style>
  .follow {
    display: grid;
    margin-inline: auto;
    width: min(100% - 2.5rem, 72rem);
  }

  .stage {
    position: sticky;
    z-index: 1;
    top: 0;
    align-self: start;
    margin-inline: -1.25rem;
    padding: 0.75rem 1.25rem 0.625rem;
    border-bottom: 1px solid var(--color-rule);
    background: var(--color-paper);
  }

  .steps {
    padding-top: 4svh;
  }

  .step {
    min-height: 52svh;
    font-size: var(--text-body);
    line-height: var(--text-body--line-height);
  }

  .step h2 {
    margin-bottom: 0.625rem;
    font-size: 1.75rem;
    font-weight: 800;
    line-height: 1.15;
  }

  .step:last-child {
    min-height: 40svh;
  }

  .heading {
    font-size: clamp(2rem, 4.5vw, 2.75rem);
    font-weight: 800;
    line-height: 1.05;
    letter-spacing: -0.02em;
  }

  .a {
    color: var(--color-blue);
    font-weight: 700;
  }

  .b {
    color: var(--color-orange-deep);
    font-weight: 700;
  }

  @media (width >= 64rem) {
    .follow {
      grid-template-columns: minmax(0, 22rem) minmax(0, 1fr);
      gap: 4rem;
    }

    .stage {
      top: calc(50svh - 13rem);
      order: 2;
      margin: 0;
      padding: 0;
      border: 0;
    }

    .steps {
      padding-top: 0;
    }

    .step,
    .step:last-child {
      display: flex;
      min-height: 74svh;
      flex-direction: column;
      justify-content: center;
    }

    .step:not(.is-on) {
      color: var(--color-dim);
    }
  }
</style>
