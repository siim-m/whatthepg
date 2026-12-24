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

  interface Search {
    readonly first: number;
    readonly entries: number;
    readonly ranges: ReadonlyArray<Range>;
  }

  const searchIn = (frame: number): Search => {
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

    // WARNING: a page can start with its high key, a bound that isn't searched, so slots may start at 2.
    const { low, high } = ranges[0] ?? now;

    return { first: low, entries: high - low, ranges };
  };

  const pages = $derived(Look.framesOf(atlas, run.trace, '_bt_binsrch').slice(-2).map(searchIn));
  const names = ['Top page of the index', 'The page it leads to'];
  const rowHeight = 14;
</script>

<div class="grid gap-6 sm:grid-cols-2">
  {#each pages as { first, entries, ranges }, index (index)}
    <div>
      <p class="text-label text-muted">{names[index]}, {entries} entries</p>
      <svg
        class="mt-1.5 block w-full"
        height={ranges.length * rowHeight + 4}
        role="img"
        aria-label="{ranges.length} rounds, from {entries} entries to one place"
      >
        {#each ranges as { low, high, mid }, step (step)}
          <rect
            x="{((low - first) / entries) * 100}%"
            y={step * rowHeight + 2}
            width="{Math.max(0.6, ((high - low) / entries) * 100)}%"
            height={rowHeight - 4}
            class="fill-blue/25"
          />
          <rect
            x="{((mid - first) / entries) * 100}%"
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
