<!-- @component The row that a run sent back, a cell for each column. -->
<script lang="ts">
  import type { Run } from '#lib/run/Run.ts';

  const { run }: { readonly run: Run } = $props();

  const result = $derived(run.reply.results.at(-1));
  const row = $derived(result?.rows[0] ?? []);
</script>

<p class="text-label text-muted">The row as your program gets it</p>
<dl class="mt-1.5 flex flex-wrap gap-x-8 gap-y-2.5">
  {#each result?.columns as { name }, index (index)}
    <div>
      <dt class="text-muted font-mono text-[0.8125rem]">{name}</dt>
      <dd class="font-mono text-[0.8125rem] font-semibold">{row[index] ?? 'NULL'}</dd>
    </div>
  {/each}
</dl>
