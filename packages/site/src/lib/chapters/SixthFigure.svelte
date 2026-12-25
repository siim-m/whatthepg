<!-- @component Runs one prepared statement again and again, and keeps score. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import Sql from '#lib/figures/Sql.svelte';
  import { strict } from '#lib/run/Strict.ts';
  import { Task } from '#lib/run/Task.svelte.ts';
  import { Follower } from './Follower.ts';
  import * as SixthRun from './SixthRun.ts';

  const { facts }: { readonly facts: SixthRun.Facts } = $props();

  const lab = getLab();
  const postgres = strict(lab);
  const task = new Task();
  const server = new Follower(lab, SixthRun.session);
  const recorded = untrack(() => facts.executions);
  const mostPages = Math.max(...recorded.map(({ pages }) => pages));

  let executions = $state.raw<ReadonlyArray<SixthRun.Execution>>(recorded.slice(0, 1));
  let wanted = $state(1);
  let isLive = $state(false);

  const last = $derived(executions.at(-1));
  const isDone = $derived((task.isRunning ? wanted : executions.length) >= recorded.length);

  const executeLive = async (): Promise<void> => {
    const atlas = await lab.atlas();

    const runOnce = async (): Promise<SixthRun.Execution> =>
      SixthRun.executionOf(atlas, await postgres.run(SixthRun.session, SixthRun.sql));

    while (executions.length < wanted) {
      let measured = executions;

      // WARNING: the counter is the server's, so it has to run what the figure already shows too.
      const repeat = async (): Promise<void> => {
        measured = [];
        await SixthRun.warmUp(postgres);

        while (measured.length < executions.length) measured = [...measured, await runOnce()];
      };

      const next = await server.step(repeat, runOnce);

      executions = [...measured, next];
      isLive = true;
    }
  };

  const execute = (): void => {
    if (task.isRunning) {
      wanted += 1;

      return;
    }

    wanted = executions.length + 1;

    if (server.canStep()) {
      task.start(executeLive);

      return;
    }

    task.failure = undefined;
    executions = recorded.slice(0, wanted);
    isLive = false;
  };

  const restart = (): void => {
    server.leave();
    executions = [];
    isLive = false;
    execute();
  };
</script>

<div class="rounded-sign border-ink overflow-hidden border-2">
  <div
    class="border-rule bg-ground border-b px-5 py-4 font-mono text-[0.9375rem] leading-relaxed sm:px-7"
  >
    <p class="text-muted"><Sql text={SixthRun.prepareSql} />;</p>
    <p class="mt-1 font-bold"><Sql text={SixthRun.sql} />;</p>
  </div>
  <div class="p-5 sm:p-7">
    <div class="flex flex-wrap items-center gap-x-2.5 gap-y-3">
      <Button
        isPrimary
        isDisabled={isDone}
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
        {const isWanted = $derived(task.isRunning && index >= executions.length && index < wanted)}
        <li
          class="grid h-8 grid-cols-[1.25rem_3.75rem_1fr] items-center gap-2 max-sm:h-12 sm:grid-cols-[1.75rem_4.5rem_1fr] sm:gap-3"
        >
          <span
            class={[
              'pt-0.5 text-right',
              execution === undefined && !isWanted ? 'text-quiet' : 'text-muted',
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
          {:else if isWanted}
            <span class="waiting text-label text-muted col-start-3 pt-0.5">
              {index === executions.length && lab.engine._tag === 'Ready' ? 'Running' : 'Waiting'}
            </span>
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
