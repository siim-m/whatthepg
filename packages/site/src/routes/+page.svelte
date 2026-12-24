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
  import Hero from '#lib/hero/Hero.svelte';
  import JourneySection from '#lib/journey/JourneySection.svelte';
  import PlaygroundSection from '#lib/playground/PlaygroundSection.svelte';

  const { data } = $props();

  const title = 'Watch your query run through Postgres';

  const description =
    'PostgreSQL 19 running in your browser, with every line of C that your query runs lighting up. Eight places where one tiny change sends it somewhere else.';

  const lab = new Lab();

  setLab(lab);

  if (browser) onDestroy(lab.dispose);
</script>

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
    content="share.png"
  />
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

<main>
  <Hero sourceLines={data.summary.sourceLines} />

  <section class="pt-20 sm:pt-28">
    <div class="column text-body space-y-5">
      <h2 class="text-[clamp(2.25rem,5vw,3.25rem)] leading-none font-extrabold tracking-[-0.02em]">
        One lookup, eight stops
      </h2>
      <p>
        You ask for order 42 and get one row back. In between, the server reads your text, finds out
        what you mean, prices a few ways to do it, picks one and carries it out. Here is that query
        at eight points along the way. The code is Postgres’ own, dark where this query ran it and
        pale where it didn’t, and the values in blue are what the variables held.
      </p>
    </div>
    <Nearby height={200}><JourneySection /></Nearby>
  </section>

  <DecimalChapter facts={data.summary.lookup} />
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
