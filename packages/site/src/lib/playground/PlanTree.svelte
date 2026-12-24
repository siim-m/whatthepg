<!-- @component A plan as a tree, with what was expected of each step and what came of it. -->
<script lang="ts">
  import * as Plan from '@wyq/trace/Plan';
  import * as Format from '#lib/figures/Format.ts';
  import PlanTree from './PlanTree.svelte';

  const { node, depth = 0 }: { readonly node: Plan.PlanNode; readonly depth?: number } = $props();

  const condition = $derived(
    node['Index Cond'] ??
      node['Hash Cond'] ??
      node['Merge Cond'] ??
      node['Join Filter'] ??
      node.Filter ??
      node['Sort Key']?.join(', ')
  );
</script>

<li class={[depth > 0 && 'mt-1 border-l-2 border-rule pl-4']}>
  <p class="pt-2 text-[1.0625rem] font-bold">{Plan.title(node)}</p>
  {#if condition !== undefined}
    <p class="text-muted font-mono text-[0.8125rem] break-words">{condition}</p>
  {/if}
  <p class="tabular text-label">
    Expected {Format.plural(node['Plan Rows'], 'row', 'rows')} for {node['Total Cost'].toFixed(2)},
    got {Format.count(node['Actual Rows'] ?? 0)}{(node['Actual Loops'] ?? 1) > 1
      ? ` a time, ${Format.count(node['Actual Loops'] ?? 1)} times`
      : ''}
  </p>
  {#if node.Plans !== undefined}
    <ul>
      {#each node.Plans as child, index (index)}
        <PlanTree
          node={child}
          depth={depth + 1}
        />
      {/each}
    </ul>
  {/if}
</li>
