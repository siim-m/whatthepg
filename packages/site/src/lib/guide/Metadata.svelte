<script lang="ts">
  import { brand, type Page } from './Site.ts';

  const {
    path,
    title,
    description,
    address,
  }: {
    readonly path: Page;
    readonly title: string;
    readonly description: string;
    readonly address: string | undefined;
  } = $props();

  const url = $derived(address && address + path);
</script>

<svelte:head>
  <title>{title}</title>
  <meta
    name="theme-color"
    content="#0d1014"
  />
  <meta
    property="og:site_name"
    content={brand}
  />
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
    content={path === 'how-it-works' ? 'article' : 'website'}
  />
  {#if url}
    <link
      rel="canonical"
      href={url}
    />
    <meta
      property="og:url"
      content={url}
    />
    <meta
      property="og:image"
      content={address + 'share.jpg'}
    />
    <meta
      property="og:image:type"
      content="image/jpeg"
    />
    <meta
      property="og:image:width"
      content="1200"
    />
    <meta
      property="og:image:height"
      content="630"
    />
    <meta
      property="og:image:alt"
      content="What the PG? A recorded Postgres query deciding between two indexes."
    />
    <meta
      name="twitter:card"
      content="summary_large_image"
    />
  {:else}
    <meta
      name="robots"
      content="noindex"
    />
  {/if}
  <link
    rel="icon"
    href="favicon.png"
    type="image/png"
    sizes="96x96"
  />
  <link
    rel="icon"
    href="favicon.svg"
    type="image/svg+xml"
  />
  <link
    rel="apple-touch-icon"
    href="apple-touch-icon.png"
  />
</svelte:head>
