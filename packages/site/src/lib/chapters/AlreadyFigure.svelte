<!-- @component Adds a condition that changes nothing, and people from Reykjavik until it stops hurting. -->
<script lang="ts">
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import { strict } from '#lib/run/Strict.ts';
  import { Task } from '#lib/run/Task.svelte.ts';
  import * as AlreadyTrue from './AlreadyTrue.ts';

  const { facts }: { readonly facts: AlreadyTrue.Facts } = $props();

  const lab = getLab();
  const postgres = strict(lab);
  const task = new Task();

  let hasCondition = $state(true);
  let signUps = $state(0);
  let measured = $state.raw<AlreadyTrue.Measured>();
  let signUpsOnServer = 0;

  const isShown = (candidate: AlreadyTrue.Measured | undefined): boolean =>
    candidate?.signUps === signUps && candidate.hasCondition === hasCondition;

  const isLive = $derived(isShown(measured));
  const shown = $derived(isLive ? measured : facts.measured.find(isShown));
  const isSlow = $derived((shown?.scans ?? 0) > 2);
  const mostCalls = $derived(Math.max(...facts.measured.map(({ calls }) => calls)));

  const bringServerTo = async (wanted: number): Promise<void> => {
    if (wanted < signUpsOnServer) {
      await lab.reset(AlreadyTrue.session);
      signUpsOnServer = 0;
    }

    while (signUpsOnServer < wanted) {
      await postgres.run(AlreadyTrue.session, AlreadyTrue.signUp(signUpsOnServer + 1), {
        isRecorded: false,
      });
      signUpsOnServer += 1;
    }
  };

  const change = (wantedSignUps: number, wantsCondition: boolean): void => {
    signUps = wantedSignUps;
    hasCondition = wantsCondition;

    if (lab.engine._tag !== 'Ready') return;

    task.start(async (isStale) => {
      await bringServerTo(wantedSignUps);

      if (isStale()) return;

      const run = await postgres.run(AlreadyTrue.session, AlreadyTrue.sqlFor(wantsCondition), {
        warmUps: 1,
      });

      measured = AlreadyTrue.measuredOf(run, wantedSignUps, wantsCondition);
    });
  };
</script>

<div class="rounded-sign border-ink overflow-hidden border-2">
  <div class="border-rule bg-ground border-b px-5 py-4 sm:px-7">
    <pre class="font-mono text-[0.9375rem] leading-relaxed wrap-anywhere whitespace-pre-wrap"><code
        >SELECT a.email, b.email
FROM users a JOIN users b ON a.name = b.name AND a.city = b.city AND a.id &lt; b.id
WHERE a.city = 'Reykjavik'{#if hasCondition}{' '}<strong class="text-orange-deep"
            >{AlreadyTrue.extraCondition}</strong
          >{/if}</code
      ></pre>
    <div class="mt-4 flex flex-wrap gap-2.5">
      <Button
        isPrimary
        onPress={() => change(signUps, !hasCondition)}
      >
        {hasCondition ? 'Remove the condition' : 'Add the condition'}
      </Button>
      <Button
        isDisabled={signUps >= AlreadyTrue.maxSignUps}
        onPress={() => change(signUps + 1, hasCondition)}
      >
        One more user in Reykjavik
      </Button>
      {#if signUps > 0}
        <Button onPress={() => change(0, hasCondition)}>Remove the new users</Button>
      {/if}
    </div>
    <p class="text-label text-muted mt-3">
      Each new user is followed by an <code class="font-mono text-[0.875rem]">ANALYZE</code>.
    </p>
  </div>
  {#if shown !== undefined}
    <div class="grid gap-x-10 gap-y-7 p-5 sm:p-7 lg:grid-cols-2">
      <div>
        <p
          class={[
            'tabular text-[2.5rem] leading-none font-extrabold',
            isSlow ? 'text-orange-deep' : 'text-blue',
          ]}
        >
          {Format.duration(shown.milliseconds)}
        </p>
        <p class="tabular mt-2 text-[1.0625rem]">
          {Format.roughly(shown.calls)} function calls for
          {Format.plural(shown.rows, 'pair', 'pairs')} of namesakes
        </p>
        <div class="bg-ground mt-3 h-8">
          <div
            class={['h-full', isSlow ? 'bg-orange' : 'bg-blue']}
            style:width="max(0.375rem, {(shown.calls / mostCalls) * 100}%)"
          ></div>
        </div>
      </div>
      <dl class="tabular text-[1.0625rem]">
        {@render line('People Postgres expects in Reykjavik', Format.count(shown.expected))}
        {@render line('People who live there', Format.count(shown.actual))}
        {@render line('Plan', shown.plan)}
      </dl>
      <div class="lg:col-span-2">
        <p class="tabular text-[1.0625rem] font-semibold">
          {Format.plural(shown.scans, 'scan', 'scans')} of the users table,
          <span class="whitespace-nowrap">{Format.roughly(shown.usersRead)}</span> users read
        </p>
        <div
          class="mt-2 flex min-h-16 flex-wrap content-start gap-1"
          aria-hidden="true"
        >
          {#each { length: shown.scans }, index (index)}
            <span class={['block h-4 w-6', isSlow ? 'bg-orange' : 'bg-blue']}></span>
          {/each}
        </div>
        <Provenance
          {isLive}
          isRunning={task.isRunning}
          failure={task.failure}
        />
      </div>
    </div>
  {/if}
</div>

{#snippet line(name: string, value: string)}
  <div class="border-rule flex justify-between gap-6 border-t py-2">
    <dt>{name}</dt>
    <dd class="text-right font-bold">{value}</dd>
  </div>
{/snippet}
