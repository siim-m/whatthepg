<!-- @component Runs one prepared statement again and again, and keeps score. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import * as SixthRun from './SixthRun.ts';

  const { facts }: { readonly facts: SixthRun.Facts } = $props();

  const lab = getLab();
  const tries = 5;
  const maxRuns = 10;

  let executions = $state.raw<ReadonlyArray<SixthRun.Execution>>(
    untrack(() => facts.executions.slice(0, 1))
  );

  let isLive = $state(false);
  let isBusy = $state(false);

  const mostPages = $derived(Math.max(...facts.executions.map(({ pages }) => pages)));
  const last = $derived(executions.at(-1));
  const hasFlipped = $derived((last?.counter ?? 0) >= tries);

  const execute = async (): Promise<void> => {
    isBusy = true;

    try {
      if (lab.engine._tag === 'Ready') {
        if (!isLive) {
          await lab.reset(SixthRun.session);
          executions = [];
        }

        isLive = true;
        const run = await lab.run(SixthRun.session, SixthRun.sql);

        executions = [...executions, SixthRun.executionOf(await lab.atlas(), run)];
      } else {
        const next = facts.executions[executions.length];

        if (next !== undefined) executions = [...executions, next];
      }
    } finally {
      isBusy = false;
    }
  };

  const restart = async (): Promise<void> => {
    if (isLive) await lab.reset(SixthRun.session);

    executions = [];
    await execute();
  };
</script>

<div class="rounded-sign border-ink overflow-hidden border-2">
  <div
    class="border-rule bg-ground border-b px-5 py-4 font-mono text-[0.9375rem] leading-relaxed sm:px-7"
  >
    <p class="text-muted">
      PREPARE recent(text) AS SELECT * FROM orders WHERE status = $1 ORDER BY placed_at DESC LIMIT
      10;
    </p>
    <p class="mt-1 font-bold">EXECUTE recent('cancelled');</p>
  </div>
  <div class="p-5 sm:p-7">
    <div class="flex flex-wrap items-center gap-x-5 gap-y-3">
      <Button
        isPrimary
        isDisabled={isBusy || executions.length >= maxRuns}
        onPress={() => void execute()}
      >
        Run it again
      </Button>
      {#if executions.length > 1}
        <Button
          isDisabled={isBusy}
          onPress={() => void restart()}
        >
          Prepare it afresh
        </Button>
      {/if}
      {#if last !== undefined}
        <p
          class={[
            'tabular pt-0.5 font-mono text-[1.0625rem] font-bold',
            hasFlipped ? 'text-orange-deep' : 'text-blue',
          ]}
        >
          {last.counter} &lt; {tries} is {last.counter < tries}
        </p>
      {/if}
    </div>
    <ol class="mt-6 grid content-start gap-1.5">
      {#each executions as execution, index (index)}
        {const isSlow = $derived(execution.counter >= tries)}
        <li class="tabular grid grid-cols-[1.75rem_4.5rem_1fr] items-center gap-3">
          <span class="text-muted pt-0.5 text-right">{index + 1}</span>
          <span class="pt-0.5 text-right text-[1.0625rem] font-bold">
            {Format.duration(execution.milliseconds)}
          </span>
          <span class="relative block h-8">
            <span
              class={['bar absolute inset-y-0 left-0', isSlow ? 'bg-orange' : 'bg-blue']}
              style:width="max(0.375rem, {(execution.pages / mostPages) * 100}%)"
            ></span>
            <span class={['absolute top-1 text-label', isSlow ? 'left-3 font-semibold' : 'left-4']}>
              {Format.plural(execution.pages, 'page', 'pages')}, through {execution.index}
            </span>
          </span>
        </li>
      {/each}
      {#each { length: Math.max(0, facts.executions.length - executions.length) }, index (index)}
        <li class="tabular grid h-8 grid-cols-[1.75rem_4.5rem_1fr] items-center gap-3">
          <span class="text-quiet pt-0.5 text-right">{executions.length + index + 1}</span>
        </li>
      {/each}
    </ol>
    <Provenance
      {isLive}
      isRunning={isBusy}
    />
  </div>
</div>

<style>
  .bar {
    animation: grow 0.4s ease-out;
    transform-origin: left;
  }

  @keyframes grow {
    from {
      transform: scaleX(0);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .bar {
      animation: none;
    }
  }
</style>
