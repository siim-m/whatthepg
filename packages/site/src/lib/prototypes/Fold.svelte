<!-- @component A chapter behind its title and outcome, built once it is opened. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    readonly id: string;
    readonly title: string;
    readonly summary: string;
    readonly children: Snippet;
  }

  const { id, title, summary, children }: Props = $props();

  let isOpen = $state(false);
</script>

<details
  class="border-rule border-b first:border-t"
  bind:open={isOpen}
>
  <summary class="hover:bg-ground py-5">
    <span class="column flex items-baseline gap-4">
      <span class="grow">
        <span class="block text-[1.5rem] leading-tight font-extrabold">{title}</span>
        <span class="mt-1 block text-[1.0625rem] leading-snug">{summary}</span>
      </span>
      <span
        class="text-[1.75rem] leading-none"
        aria-hidden="true"
      >
        {isOpen ? '−' : '+'}
      </span>
    </span>
  </summary>
  {#if isOpen}
    <div
      class="chapter pb-16"
      data-chapter={id}
    >
      {@render children()}
    </div>
  {/if}
</details>

<style>
  summary {
    list-style: none;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  /* The summary has said the title already. */
  .chapter > :global(section) {
    padding-top: 0;
  }

  .chapter > :global(section > .column:first-child) {
    display: none;
  }
</style>
