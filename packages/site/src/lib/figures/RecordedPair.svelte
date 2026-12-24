<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import type { Snippet } from 'svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import type { Pair } from '#lib/run/Decide.ts';

  interface Props {
    readonly name: string;
    readonly children: Snippet<[pair: Pair, atlas: Atlas.Atlas]>;
  }

  const { name, children }: Props = $props();

  const lab = getLab();
  const [atlas, [a, b]] = $derived(await Promise.all([lab.atlas(), lab.recording(name)]));
</script>

{#if a !== undefined && b !== undefined}{@render children([a, b], atlas)}{/if}
