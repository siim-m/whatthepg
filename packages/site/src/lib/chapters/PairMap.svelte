<!-- @component The map of all source code with two recorded runs printed over each other. -->
<script lang="ts">
  import SourceDialog from '#lib/code/SourceDialog.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import SourceMap from '#lib/map/SourceMap.svelte';

  const { name }: { readonly name: string } = $props();

  const lab = getLab();

  const [atlas, map, runs] = $derived(
    await Promise.all([lab.atlas(), lab.map(), lab.recording(name)])
  );

  let opened = $state.raw<{ readonly functionIndex: number; readonly line: number }>();
</script>

<div class="relative mx-3 h-[34rem] sm:h-[36rem]">
  <SourceMap
    {atlas}
    data={map}
    {runs}
    clock={1}
    onOpen={(functionIndex, line) => (opened = { functionIndex, line })}
  />
</div>
<SourceDialog
  {atlas}
  {runs}
  functionIndex={opened?.functionIndex}
  line={opened?.line}
  onClose={() => (opened = undefined)}
/>
