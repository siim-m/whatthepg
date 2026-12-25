<!-- @component Runs the slow query with the fix in it. -->
<script lang="ts">
  import * as LimitCliff from '#lib/chapters/LimitCliff.ts';
  import { rowsRead } from '#lib/chapters/RowsRead.ts';
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import { strict } from '#lib/run/Strict.ts';
  import { Task } from '#lib/run/Task.svelte.ts';

  const { facts }: { readonly facts: LimitCliff.Facts } = $props();

  const lab = getLab();
  const task = new Task();
  const sql = $derived(`${LimitCliff.sql} + 0 LIMIT ${facts.lastSlow}`);

  let answer = $state<string>();

  const run = (): void => {
    if (lab.engine._tag === 'Failed') lab.tryAgain();
    else lab.wake();

    task.start(async () => {
      const result = await strict(lab).run(LimitCliff.session, sql, {
        isRecorded: false,
        warmUps: 2,
      });

      answer = `${Format.duration(result.milliseconds)}, ${Format.count(rowsRead(result))} orders read`;
    });
  };
</script>

<div class="border-ink rounded-sign border-2 p-5">
  <p class="mb-4 font-mono text-[0.9375rem] leading-relaxed wrap-anywhere">
    {LimitCliff.sql} <strong class="text-blue">+ 0</strong> LIMIT {facts.lastSlow}
  </p>
  <div class="flex flex-wrap items-center gap-4">
    <Button onPress={run}>Run it</Button>
    <p
      class="tabular pt-0.5 text-[1.0625rem] font-bold"
      role="status"
    >
      {#if task.isRunning}
        <span class="text-muted font-normal">
          {lab.engine._tag === 'Ready' ? 'Running.' : 'This runs when Postgres has loaded.'}
        </span>
      {:else}
        {task.failure ?? answer ?? ''}
      {/if}
    </p>
  </div>
</div>
