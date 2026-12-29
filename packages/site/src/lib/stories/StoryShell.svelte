<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import Icon from '#lib/site/Icon.svelte';
  import { storyNav, type StoryNav } from '#lib/site/Site.ts';
  import TopBar from '#lib/site/TopBar.svelte';

  const {
    slug,
    title,
    lead,
    children,
  }: {
    readonly slug: StoryNav['slug'];
    readonly title: string;
    readonly lead: string;
    readonly children: Snippet;
  } = $props();

  let ready = $state(false);

  onMount(() => {
    ready = true;
  });

  const index = $derived(storyNav.findIndex((item) => item.slug === slug));

  const next = $derived(
    index >= 0 && index < storyNav.length - 1 ? storyNav[index + 1] : undefined
  );

  const prev = $derived(index > 0 ? storyNav[index - 1] : undefined);
</script>

<div
  class="studio site-page"
  data-ready={ready ? '' : undefined}
>
  <TopBar current="story" />

  <main>
    <div class="crumb">
      <a href="./">
        <Icon
          name="left"
          size={16}
        />All stories
      </a>
    </div>

    <header class="story-head">
      <h1 tabindex="-1">{title}</h1>
      <p class="lead">{lead}</p>
    </header>

    <div class="content">
      {@render children()}
    </div>

    <nav
      class="pager"
      aria-label="More stories"
    >
      {#if prev}
        <a
          class="prev"
          href={prev.slug}
        >
          <span>Previous</span>
          <strong>
            <Icon
              name="left"
              size={16}
            />{prev.short}
          </strong>
        </a>
      {:else}
        <a
          class="prev"
          href="./"
        >
          <span>Back</span>
          <strong>
            <Icon
              name="left"
              size={16}
            />All stories
          </strong>
        </a>
      {/if}
      {#if next}
        <a
          class="next"
          href={next.slug}
        >
          <span>Next story</span>
          <strong>
            {next.short}
            <Icon
              name="arrow"
              size={16}
            />
          </strong>
        </a>
      {:else}
        <a
          class="next"
          href="trace"
        >
          <span>Try your own</span>
          <strong>
            Open SQL Tracer
            <Icon
              name="arrow"
              size={16}
            />
          </strong>
        </a>
      {/if}
    </nav>
  </main>
</div>

<style>
  main {
    width: min(100%, 780px);
    padding: clamp(24px, 4.2vh, 46px) var(--outer) 64px;
    margin: 0 auto;
  }
  .crumb {
    display: none;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-size: 13.5px;
    color: var(--soft);
    margin-bottom: 14px;
  }
  .crumb a {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: var(--muted);
    text-decoration: none;
    min-height: 36px;
  }
  .crumb a:hover {
    color: var(--accent);
  }
  .story-head {
    margin-bottom: 28px;
  }
  h1 {
    font-size: clamp(32px, 4.2vw, 52px);
    font-weight: 680;
    line-height: 1.06;
    letter-spacing: -0.045em;
    text-wrap: balance;
  }
  .lead {
    color: var(--body-text);
    font-size: clamp(17px, 1.45vw, 20px);
    line-height: 1.5;
    letter-spacing: -0.2px;
    margin-top: 14px;
    max-width: 64ch;
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: 32px;
  }
  .content :global(section.prose) {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .content :global(section.prose h2) {
    font-size: clamp(22px, 2.2vw, 28px);
    font-weight: 650;
    letter-spacing: -0.035em;
    line-height: 1.18;
    color: var(--ink);
  }
  .content :global(section.prose p) {
    font-size: clamp(16px, 1.3vw, 18px);
    line-height: 1.62;
    color: var(--body-text);
  }
  .content :global(section.prose strong) {
    color: var(--ink);
    font-weight: 620;
  }
  .content :global(section.prose code) {
    font-size: 0.88em;
    color: var(--ink);
    background: var(--surface);
    padding: 1px 5px;
    border-radius: 4px;
  }
  .content :global(section.prose a) {
    color: var(--accent);
    text-decoration: underline;
    text-decoration-color: #7ae4be55;
    text-underline-offset: 3px;
  }
  .content :global(section.prose a:hover) {
    text-decoration-color: var(--accent);
  }

  .pager {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
    margin-top: 48px;
    padding-top: 26px;
    border-top: 1px solid var(--rule);
  }
  .pager a {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 14px 18px;
    border-radius: 10px;
    border: 1px solid var(--stroke);
    background: var(--shade);
    text-decoration: none;
    color: var(--ink);
  }
  .pager a:hover {
    border-color: var(--accent);
    background: var(--surface);
  }
  .pager .next {
    align-items: flex-end;
    text-align: right;
  }
  .pager span {
    font-size: 12.5px;
    color: var(--soft);
  }
  .pager strong {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 16px;
    font-weight: 620;
  }
  .pager .next strong {
    color: var(--accent);
  }
  @media (max-width: 440px) {
    .crumb {
      display: flex;
    }
  }
  @media (max-width: 560px) {
    .pager {
      grid-template-columns: minmax(0, 1fr);
    }
    .pager .next {
      align-items: flex-start;
      text-align: left;
    }
  }
</style>
