<!-- @component Loads a chapter's two recorded runs once its figure comes near the screen. -->
<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import type { Snippet } from 'svelte';
  import type { Pair } from '#lib/run/Decide.ts';
  import Nearby from './Nearby.svelte';
  import RecordedPair from './RecordedPair.svelte';

  interface Props {
    readonly name: string;
    /** Room to hold for the figure, in rem. */
    readonly height: number;
    readonly children: Snippet<[pair: Pair, atlas: Atlas.Atlas]>;
  }

  const { name, height, children }: Props = $props();
</script>

<Nearby {height}>
  <RecordedPair
    {name}
    {children}
  />
</Nearby>
