<script lang="ts">
  import type { Snippet } from 'svelte';

  const { children }: { readonly children: Snippet } = $props();
</script>

<div class="prose column">{@render children()}</div>

<style>
  .prose {
    padding-block: 1.75rem;
    font-size: var(--text-body);
    line-height: var(--text-body--line-height);
  }

  .prose :global(p + p) {
    margin-top: 1.15rem;
  }

  .prose :global(code) {
    padding: 0.125rem 0.3125rem 0;
    border-radius: 0.1875rem;
    background: var(--color-ground);
    font-family: var(--font-mono);
    font-size: 0.88em;
    overflow-wrap: anywhere;
  }

  .prose :global(h3) {
    margin-top: 1.5rem;
    font-size: 1.625rem;
    font-weight: 800;
    line-height: 1.2;
  }

  .prose :global(h3 + p) {
    margin-top: 0.625rem;
  }

  .prose :global(a) {
    text-decoration: underline;
    text-decoration-color: var(--color-faint);
    text-underline-offset: 0.2em;
  }

  .prose :global(.a) {
    color: var(--color-blue);
    font-weight: 700;
  }

  .prose :global(.b) {
    color: var(--color-orange-deep);
    font-weight: 700;
  }
</style>
