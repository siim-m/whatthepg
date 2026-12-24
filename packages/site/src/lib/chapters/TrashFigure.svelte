<!-- @component One real 8 kB page, byte for byte, while a user on it is updated and read. -->
<script lang="ts">
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import { strict } from '#lib/run/Strict.ts';
  import { Task } from '#lib/run/Task.svelte.ts';
  import * as RawPage from './RawPage.ts';
  import * as TrashDay from './TrashDay.ts';
  import TrashPage from './TrashPage.svelte';

  const lab = getLab();
  const postgres = strict(lab);
  const facts = await lab.facts('trash', TrashDay.Facts);
  const task = new Task();

  type Query = 'Update' | 'Select';

  type Press = Query | 'Start over';

  const startingUpdates = 18;

  const recordedAt = (kind: Query, updates: number): TrashDay.Step | undefined =>
    facts.steps.find((step) => step.kind === kind && step.updates === updates);

  const firstStep = recordedAt('Update', startingUpdates);

  const read = (step: TrashDay.Step | undefined): RawPage.RawPage =>
    RawPage.read(RawPage.fromHex(step?.page ?? ''), TrashDay.user);

  let step = $state.raw(firstStep);
  let versionsBefore = $state(0);
  let isLive = $state(false);
  let presses: ReadonlyArray<Press> = [];

  const page = $derived(read(step));

  const versionsThrownOut = $derived(
    versionsBefore + (step?.kind === 'Update' ? 1 : 0) - page.oldVersions
  );

  const advance = (next: TrashDay.Step | undefined): void => {
    if (next === undefined) return;

    versionsBefore = page.oldVersions;
    step = next;
  };

  const bringServerToThisPoint = async (): Promise<void> => {
    if (isLive) return;

    await lab.reset(TrashDay.session);

    for (let update = 0; update < (step?.updates ?? 0); update += 1) {
      await postgres.run(TrashDay.session, TrashDay.updateSql, { isRecorded: false });
    }

    if (step?.kind === 'Select') {
      await postgres.run(TrashDay.session, TrashDay.selectSql, { isRecorded: false });
    }

    isLive = true;
  };

  const updatesAfter = (query: Query): number =>
    (step?.updates ?? 0) + (query === 'Update' ? 1 : 0);

  const perform = async (query: Query): Promise<void> => {
    await bringServerToThisPoint();

    const run = await postgres.run(
      TrashDay.session,
      query === 'Update' ? TrashDay.updateSql : TrashDay.selectSql
    );

    const effect = query === 'Select' ? TrashDay.effectOf(await lab.atlas(), run) : {};

    advance({
      kind: query,
      updates: updatesAfter(query),
      page: await TrashDay.readPage(postgres, facts.block),
      ...effect,
    });
  };

  const startOver = async (): Promise<void> => {
    if (isLive) await lab.reset(TrashDay.session);

    isLive = false;
    versionsBefore = 0;
    step = firstStep;
  };

  const catchUp = async (): Promise<void> => {
    try {
      for (let next = presses[0]; next !== undefined; next = presses[0]) {
        presses = presses.slice(1);
        await (next === 'Start over' ? startOver() : perform(next));
      }
    } catch (error) {
      presses = [];
      isLive = false;

      throw error;
    }
  };

  const press = (pressed: Press): void => {
    if (lab.engine._tag === 'Ready') {
      presses = pressed === 'Start over' ? [pressed] : [...presses, pressed];
      task.start(catchUp);
    } else if (pressed === 'Start over') void startOver();
    else advance(recordedAt(pressed, updatesAfter(pressed)));
  };

  const isLast = $derived(
    !isLive &&
      lab.engine._tag !== 'Ready' &&
      recordedAt('Update', (step?.updates ?? 0) + 1) === undefined
  );
</script>

<div class="rounded-sign border-ink overflow-hidden border-2">
  <div class="border-rule bg-ground flex flex-wrap items-center gap-2.5 border-b px-5 py-4 sm:px-7">
    <Button
      isDisabled={isLast}
      onPress={() => press('Update')}
    >
      <span class="font-mono text-[0.9375rem]">UPDATE</span>
    </Button>
    <Button
      isPrimary
      onPress={() => press('Select')}
    >
      <span class="font-mono text-[0.9375rem]">SELECT</span>
    </Button>
    <Button onPress={() => press('Start over')}>Start over</Button>
    <p class="tabular ml-auto pt-0.5 text-[1.0625rem]">
      {Format.plural(step?.updates ?? 0, 'update', 'updates')} so far
    </p>
  </div>
  <div class="px-5 py-5 sm:px-7">
    <dl class="tabular flex flex-wrap gap-x-10 gap-y-2 text-[1.0625rem]">
      <div>
        <dt class="inline">Old versions of user {Format.count(TrashDay.user)} on the page:</dt>
        <dd class="inline font-bold">{page.oldVersions}</dd>
      </div>
      <div>
        <dt class="inline">Free space for a new row:</dt>
        <dd class="inline font-bold">{Format.count(page.freeBytes)} bytes</dd>
      </div>
      {#if versionsThrownOut > 0}
        <div>
          <dt class="inline">The {step?.kind === 'Update' ? 'UPDATE' : 'SELECT'} threw out:</dt>
          <dd class="text-orange-deep inline font-bold">
            {Format.plural(versionsThrownOut, 'version', 'versions')}
          </dd>
        </div>
      {:else if step?.versions !== undefined}
        <div>
          <dt class="inline">The SELECT looked at:</dt>
          <dd class="inline font-bold">{Format.plural(step.versions, 'version', 'versions')}</dd>
        </div>
      {/if}
    </dl>
    <TrashPage {page} />
    <Provenance
      {isLive}
      isRunning={task.isRunning}
      failure={task.failure}
    />
  </div>
</div>
