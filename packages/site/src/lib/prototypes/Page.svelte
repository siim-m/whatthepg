<!-- @component What every prototype needs around it: the engine's page side and a title. -->
<script lang="ts">
  import { browser } from '$app/env';
  import type { Snippet } from 'svelte';
  import { onDestroy } from 'svelte';
  import { Lab, setLab } from '#lib/data/Lab.svelte.ts';

  const { title, children }: { readonly title: string; readonly children: Snippet } = $props();

  const lab = new Lab();

  setLab(lab);

  if (browser) onDestroy(lab.dispose);
</script>

<svelte:head>
  <title>{title}</title>
  <meta
    name="robots"
    content="noindex"
  />
  <link
    rel="icon"
    href="favicon.svg"
    type="image/svg+xml"
  />
</svelte:head>

<main>{@render children()}</main>
