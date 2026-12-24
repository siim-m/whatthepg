<!-- @component The ranges a B-tree page search went through, from the whole page down to one entry. -->
<script lang="ts">
  import type * as Atlas from '@wyq/trace/Atlas';
  import * as Explain from '@wyq/trace/Explain';
  import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
  import * as Look from '#lib/run/Look.ts';
  import type { Run } from '#lib/run/Run.ts';

  interface Props {
    readonly atlas: Atlas.Atlas;
    readonly run: Run;
    readonly source: FunctionSource;
  }

  const { atlas, run, source }: Props = $props();

  interface Range {
    readonly low: number;
    readonly high: number;
    readonly mid: number;
  }

  const rangesOf = (frame: number): ReadonlyArray<Range> => {
    const names = new Map(source.detail.values.map(({ site, name }) => [site, name]));
    const now = { low: 0, high: 0 };
    const ranges: Array<Range> = [];

    for (const { event, site } of Explain.ownEvents(atlas, run.trace, frame)) {
      const name = names.get(site);
      const value = Explain.valueAt(atlas, run.trace, event);

      if (value?._tag !== 'Integer') continue;

      if (name === 'low') now.low = value.value;
      else if (name === 'high') now.high = value.value;
      else if (name === 'mid') ranges.push({ ...now, mid: value.value });
    }

    return ranges;
  };

  const pages = $derived(Look.framesOf(atlas, run.trace, '_bt_binsrch').slice(-2).map(rangesOf));
  const names = ['Top page of the index', 'The page it leads to'];
  const rowHeight = 14;
</script>

<div class="grid gap-6 sm:grid-cols-2">
  {#each pages as ranges, index (index)}
    {const size = $derived(Math.max(...ranges.map(({ high }) => high)))}
    <div>
      <p class="text-label text-muted">{names[index]}, {size - 1} entries</p>
      <svg
        class="mt-1.5 block w-full"
        height={ranges.length * rowHeight + 4}
        role="img"
        aria-label="{ranges.length} halvings from {size - 1} entries to one"
      >
        {#each ranges as { low, high, mid }, step (step)}
          <rect
            x="{((low - 1) / size) * 100}%"
            y={step * rowHeight + 2}
            width="{Math.max(0.6, ((high - low) / size) * 100)}%"
            height={rowHeight - 4}
            class="fill-blue/25"
          />
          <rect
            x="{((mid - 1) / size) * 100}%"
            y={step * rowHeight}
            width="3"
            height={rowHeight}
            class="fill-blue"
          />
        {/each}
      </svg>
    </div>
  {/each}
</div>
