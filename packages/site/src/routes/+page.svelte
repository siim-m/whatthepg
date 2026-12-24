<script lang="ts">
  import { browser } from '$app/env';
  import { onDestroy } from 'svelte';
  import AboutSection from '#lib/about/AboutSection.svelte';
  import AlreadyChapter from '#lib/chapters/AlreadyChapter.svelte';
  import BreedingChapter from '#lib/chapters/BreedingChapter.svelte';
  import DecimalChapter from '#lib/chapters/DecimalChapter.svelte';
  import LettersChapter from '#lib/chapters/LettersChapter.svelte';
  import LimitChapter from '#lib/chapters/LimitChapter.svelte';
  import PagesChapter from '#lib/chapters/PagesChapter.svelte';
  import SixthChapter from '#lib/chapters/SixthChapter.svelte';
  import TrashChapter from '#lib/chapters/TrashChapter.svelte';
  import { Lab, setLab } from '#lib/data/Lab.svelte.ts';
  import Nearby from '#lib/figures/Nearby.svelte';
  import { chaptersOf } from '#lib/hero/Chapters.ts';
  import DirectionBoard from '#lib/hero/DirectionBoard.svelte';
  import Hero from '#lib/hero/Hero.svelte';
  import JourneySection from '#lib/journey/JourneySection.svelte';
  import { holdAtTop } from '#lib/playground/HoldAtTop.ts';
  import PlaygroundSection from '#lib/playground/PlaygroundSection.svelte';

  const { data } = $props();

  const title = 'Watch your query run through Postgres';

  const description =
    'PostgreSQL 19 runs in your browser and shows which lines of its C code your query goes through. In eight places, something small sends a query down a different road.';

  const lab = new Lab();

  setLab(lab);

  if (browser) onDestroy(lab.dispose);

  const goToHash = (): void => {
    const target = document.getElementById(location.hash.slice(1));

    if (target !== null) holdAtTop(target);
  };

  // WARNING: the browser gives a reader who reloads or comes back their old place on the page.
  const arrive = () => {
    const [visit] = performance.getEntriesByType('navigation');

    if (visit instanceof PerformanceNavigationTiming && visit.type === 'navigate') goToHash();
  };
</script>

<svelte:window onhashchange={goToHash} />

<svelte:head>
  <title>{title}</title>
  <meta
    name="description"
    content={description}
  />
  <meta
    property="og:title"
    content={title}
  />
  <meta
    property="og:description"
    content={description}
  />
  <meta
    property="og:type"
    content="article"
  />
  <meta
    property="og:image"
    content="{data.address ?? ''}share.png"
  />
  <meta
    property="og:image:alt"
    content="The source code of PostgreSQL as columns of gray marks, with the lines one query ran in blue"
  />
  {#if data.address !== undefined}
    <meta
      property="og:url"
      content={data.address}
    />
    <link
      rel="canonical"
      href={data.address}
    />
  {/if}
  <meta
    name="twitter:card"
    content="summary_large_image"
  />
  <link
    rel="icon"
    href="favicon.svg"
    type="image/svg+xml"
  />
</svelte:head>

<main {@attach arrive}>
  <Hero
    sourceLines={data.summary.sourceLines}
    mapFileBytes={data.mapFileBytes}
  />

  <section class="column pt-16 sm:pt-24">
    <p class="text-body mb-8">
      Postgres often has more than one way to answer a query, and something small can decide which
      one it takes. Below are eight such places, each followed to the line of C where the roads
      part.
    </p>
    <DirectionBoard chapters={chaptersOf(data.summary.limit.lastSlow)} />
  </section>

  <DecimalChapter facts={data.summary.lookup} />

  <section
    id="lookup"
    class="scroll-mt-8 pt-28 sm:pt-40"
  >
    <div class="column text-body space-y-5">
      <h2 class="text-[clamp(2.25rem,5vw,3.25rem)] leading-none font-extrabold tracking-[-0.02em]">
        One lookup, eight stops
      </h2>
      <p>
        This is the direct road up close. You write
        <code class="bg-ground rounded-[0.1875rem] px-[0.3125rem] pt-0.5 text-[0.88em]">
          WHERE id = 42
        </code>
        and get one row back. In between, the server reads your text, finds out what you mean,
        prices a few ways to do it, picks one and carries it out. Here is that run at eight points
        along the way.
      </p>
      <p>
        The code is Postgres’ own. What this query ran is dark, what it skipped is grey, and the
        values in blue are what the variables held. Press an event number to step through the run
        from there.
      </p>
    </div>
    <Nearby height={200}><JourneySection /></Nearby>
  </section>

  <LimitChapter facts={data.summary.limit} />
  <PagesChapter facts={data.summary.pages} />
  <SixthChapter facts={data.summary.sixth} />
  <AlreadyChapter facts={data.summary.already} />
  <LettersChapter facts={data.summary.letters} />
  <TrashChapter facts={data.summary.trash} />
  <BreedingChapter facts={data.summary.breeding} />
  <PlaygroundSection />
  <AboutSection
    check={data.check}
    replay={data.replay}
    sites={data.summary.sites}
  />
</main>
