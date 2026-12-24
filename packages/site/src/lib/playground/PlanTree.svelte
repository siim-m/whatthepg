<!-- @component A plan as a tree, with what was expected of each step and what came of it. -->
<script lang="ts">
  import * as Plan from '@wyq/trace/Plan';
  import * as Format from '#lib/figures/Format.ts';
  import PlanTree from './PlanTree.svelte';

  const { node, depth = 0 }: { readonly node: Plan.PlanNode; readonly depth?: number } = $props();

  // SYNC: EXPLAIN rounds rows to two decimals, because they are an average over the loops.
  const average = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

  const outcome = $derived.by(() => {
    if (!Plan.hasRun(node)) return 'not run';

    const { 'Actual Rows': rows = 0, 'Actual Loops': loops = 1 } = node;
    const got = `got ${average.format(rows)}`;

    return loops > 1 ? `${got} a time, ${Format.count(loops)} times` : got;
  });
</script>

<li class={['min-w-0', depth > 0 && 'mt-1 border-l-2 border-rule pl-2.5 sm:pl-4']}>
  {#if node['Subplan Name'] !== undefined}
    <p class="text-label text-muted pt-2 wrap-anywhere">{node['Subplan Name']}</p>
  {/if}
  <p class="pt-2 text-[1.0625rem] leading-snug font-bold wrap-anywhere">{Plan.title(node)}</p>
  {#each Plan.details(node) as { label, text }, index (index)}
    <p class="text-muted font-mono text-[0.8125rem] wrap-anywhere whitespace-pre-wrap">
      {label}: {#each text.split(/(?<=,)/u) as piece, at (at)}{piece}<wbr />{/each}
    </p>
  {/each}
  <p class="tabular text-label">
    Expected {Format.plural(node['Plan Rows'], 'row', 'rows')} for {node['Total Cost'].toFixed(2)},
    {outcome}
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
