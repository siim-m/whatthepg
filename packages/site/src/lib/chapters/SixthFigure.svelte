<!-- @component Runs one prepared statement again and again, and keeps score. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import { Task } from '#lib/run/Task.svelte.ts';
  import * as SixthRun from './SixthRun.ts';

  const { facts }: { readonly facts: SixthRun.Facts } = $props();

  const lab = getLab();
  const task = new Task();
  const recorded = untrack(() => facts.executions);
  const mostPages = Math.max(...recorded.map(({ pages }) => pages));

  let executions = $state.raw<ReadonlyArray<SixthRun.Execution>>(recorded.slice(0, 1));
  let wanted = $state(1);
  let isLive = $state(false);

  const last = $derived(executions.at(-1));

  // WARNING: the counter is the server's, so what the recording already shows is run again before anything is added.
  const executeLive = async (): Promise<void> => {
    const atlas = await lab.atlas();
    const measured = isLive ? [...executions] : [];

    if (!isLive) await lab.reset(SixthRun.session);

    while (measured.length < wanted) {
      measured.push(SixthRun.executionOf(atlas, await lab.run(SixthRun.session, SixthRun.sql)));

      if (measured.length < executions.length) continue;

      executions = [...measured];
      isLive = true;
    }
  };

  const execute = (): void => {
    if (!task.isRunning) wanted = executions.length;

    wanted += 1;

    if (lab.engine._tag === 'Ready') task.start(executeLive);
    else executions = recorded.slice(0, wanted);
  };

  const restart = (): void => {
    executions = [];
    isLive = false;
    wanted = 0;
    execute();
  };
</script>

<div class="rounded-sign border-ink overflow-hidden border-2">
  <div
    class="border-rule bg-ground border-b px-5 py-4 font-mono text-[0.9375rem] leading-relaxed sm:px-7"
  >
    <p class="text-muted">{SixthRun.prepareSql};</p>
    <p class="mt-1 font-bold">{SixthRun.sql};</p>
  </div>
  <div class="p-5 sm:p-7">
    <div class="flex flex-wrap items-center gap-x-2.5 gap-y-3">
      <Button
        isPrimary
        isDisabled={Math.max(wanted, executions.length) >= recorded.length}
        onPress={execute}
      >
        Run it again
      </Button>
      <Button
        isDisabled={task.isRunning || executions.length < 2}
        onPress={restart}
      >
        Start over
      </Button>
      {#if last !== undefined}
        <p
          class={[
            'tabular pt-0.5 font-mono max-sm:w-full sm:pl-2.5 text-[1.0625rem] font-bold',
            last.counter < SixthRun.tries ? 'text-blue' : 'text-orange-deep',
          ]}
        >
          {last.counter} &lt; {SixthRun.tries} is {last.counter < SixthRun.tries}
        </p>
      {/if}
    </div>
    <ol class="tabular mt-6 grid gap-1.5">
      {#each { length: recorded.length }, index (index)}
        {const execution = $derived(executions[index])}
        {const isRunning = $derived(task.isRunning && index >= executions.length && index < wanted)}
        <li
          class="grid h-8 grid-cols-[1.25rem_3.75rem_1fr] items-center gap-2 max-sm:h-12 sm:grid-cols-[1.75rem_4.5rem_1fr] sm:gap-3"
        >
          <span
            class={[
              'pt-0.5 text-right',
              execution === undefined && !isRunning ? 'text-quiet' : 'text-muted',
            ]}
          >
            {index + 1}
          </span>
          {#if execution !== undefined}
            {const isSlow = $derived(execution.counter >= SixthRun.tries)}
            <span class="pt-0.5 text-right text-[1.0625rem] font-bold">
              {Format.duration(execution.milliseconds)}
            </span>
            <span class="relative flex h-full items-center">
              <span
                class={['bar absolute inset-y-0 left-0', isSlow ? 'bg-orange' : 'bg-blue']}
                style:width="max(0.375rem, {(execution.pages / mostPages) * 100}%)"
              ></span>
              <span
                class={[
                  'relative flex pt-0.5 text-label max-sm:flex-col max-sm:leading-tight sm:gap-x-[0.5ch]',
                  isSlow ? 'pl-3 font-semibold' : 'pl-4',
                ]}
              >
                <span>{Format.plural(execution.pages, 'page', 'pages')}</span>
                <span><span class="max-sm:hidden">through</span> {execution.index}</span>
              </span>
            </span>
          {:else if isRunning}
            <span class="waiting text-label text-muted col-start-3 pt-0.5">Running</span>
          {/if}
        </li>
      {/each}
    </ol>
    <Provenance
      {isLive}
      isRunning={task.isRunning}
      failure={task.failure}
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

  .waiting {
    visibility: hidden;
    animation: appear 0s 0.2s forwards;
  }

  @keyframes appear {
    to {
      visibility: visible;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .bar {
      animation: none;
    }
  }
</style>
