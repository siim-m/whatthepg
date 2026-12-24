<!-- @component Adds a condition that changes nothing, and people from Reykjavik until it stops hurting. -->
<script lang="ts">
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import * as AlreadyTrue from './AlreadyTrue.ts';

  const { facts }: { readonly facts: AlreadyTrue.Facts } = $props();

  const lab = getLab();

  let hasCondition = $state(true);
  let signUps = $state(0);
  let measured = $state.raw<AlreadyTrue.Measured>();
  let latest = 0;

  const recorded = $derived(
    facts.measured.find(
      (candidate) => candidate.signUps === signUps && candidate.hasCondition === hasCondition
    )
  );

  const isLive = $derived(measured?.signUps === signUps && measured.hasCondition === hasCondition);
  const shown = $derived(isLive ? measured : recorded);
  const isSlow = $derived((shown?.passes ?? 0) > 2 && shown?.expected === 1);
  const mostCalls = $derived(Math.max(...facts.measured.map(({ calls }) => calls)));

  let isRunning = $state(false);

  const change = async (wantedSignUps: number, wantsCondition: boolean): Promise<void> => {
    signUps = wantedSignUps;
    hasCondition = wantsCondition;

    if (lab.engine._tag !== 'Ready') return;

    latest += 1;
    const asked = latest;
    const session = AlreadyTrue.sessionAfter(wantedSignUps);
    const sql = AlreadyTrue.sqlFor(wantsCondition);

    isRunning = true;
    await lab.run(session, sql, { isRecorded: false });

    if (asked !== latest) return;

    const run = await lab.run(session, sql);

    if (asked !== latest) return;

    measured = AlreadyTrue.measuredOf(run, wantedSignUps, wantsCondition);
    isRunning = false;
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
        isPressed={hasCondition}
        onPress={() => void change(signUps, !hasCondition)}
      >
        {hasCondition ? 'Remove the condition' : 'Add the condition'}
      </Button>
      <Button
        isDisabled={signUps >= AlreadyTrue.maxSignUps}
        onPress={() => void change(signUps + 1, hasCondition)}
      >
        One more user in Reykjavik
      </Button>
      {#if signUps > 0}
        <Button onPress={() => void change(0, hasCondition)}>Remove the new users</Button>
      {/if}
    </div>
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
      <dl class="tabular grid grid-cols-[1fr_auto] content-start text-[1.0625rem]">
        <dt class="border-rule border-t py-2">People Postgres expects in Reykjavik</dt>
        <dd class="border-rule border-t py-2 text-right font-bold">
          {Format.count(shown.expected)}
        </dd>
        <dt class="border-rule border-t py-2">People who live there</dt>
        <dd class="border-rule border-t py-2 text-right font-bold">{Format.count(shown.actual)}</dd>
        <dt class="border-rule border-t py-2">Plan</dt>
        <dd class="border-rule border-t py-2 text-right font-bold">{shown.join}</dd>
      </dl>
      <div class="lg:col-span-2">
        <p class="text-[1.0625rem] font-semibold">
          Goes through the users {Format.plural(shown.passes, 'time', 'times')}
        </p>
        <div
          class="mt-2 flex min-h-16 flex-wrap content-start gap-1"
          aria-hidden="true"
        >
          {#each { length: shown.passes }, index (index)}
            <span class={['block h-4 w-6', isSlow ? 'bg-orange' : 'bg-blue']}></span>
          {/each}
        </div>
        <Provenance
          {isLive}
          {isRunning}
        />
      </div>
    </div>
  {/if}
</div>
