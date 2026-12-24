<!-- @component One real 8 kB page, byte for byte, while a user on it is updated and read. -->
<script lang="ts">
  import Button from '#lib/controls/Button.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import Sql from '#lib/figures/Sql.svelte';
  import { strict } from '#lib/run/Strict.ts';
  import { Task } from '#lib/run/Task.svelte.ts';
  import { Follower } from './Follower.ts';
  import * as RawPage from './RawPage.ts';
  import * as TrashDay from './TrashDay.ts';
  import TrashPage from './TrashPage.svelte';

  const lab = getLab();
  const postgres = strict(lab);
  const facts = await lab.facts('trash', TrashDay.Facts);
  const task = new Task();
  const server = new Follower(lab, TrashDay.session);

  type Query = 'Update' | 'Select';

  type Press = Query | 'Start over';

  const sqlOf = { Update: TrashDay.updateSql, Select: TrashDay.selectSql } as const;

  const startingUpdates = 18;

  const firstQueries: ReadonlyArray<Query> = Array.from(
    { length: startingUpdates },
    () => 'Update'
  );

  const recordedAt = (kind: Query, updates: number): TrashDay.Step | undefined =>
    facts.steps.find((step) => step.kind === kind && step.updates === updates);

  const start = {
    step: recordedAt('Update', startingUpdates),
    isLive: false,
    versionsBefore: 0,
  };

  let shown = $state.raw(start);
  let presses: ReadonlyArray<Press> = [];
  let queriesSoFar = firstQueries;

  const step = $derived(shown.step);
  const page = $derived(RawPage.read(RawPage.fromHex(step?.page ?? ''), TrashDay.user));

  const versionsThrownOut = $derived(
    shown.versionsBefore + (step?.kind === 'Update' ? 1 : 0) - page.oldVersions
  );

  const advance = (query: Query, next: TrashDay.Step, isLive: boolean): void => {
    queriesSoFar = [...queriesSoFar, query];
    shown = { step: next, isLive, versionsBefore: page.oldVersions };
  };

  const retrace = async (): Promise<void> => {
    for (const query of queriesSoFar) {
      await postgres.run(TrashDay.session, sqlOf[query], { isRecorded: false });
    }
  };

  const updatesAfter = (query: Query): number =>
    (step?.updates ?? 0) + (query === 'Update' ? 1 : 0);

  const perform = async (query: Query): Promise<void> => {
    const next = await server.step(retrace, async () => {
      const run = await postgres.run(TrashDay.session, sqlOf[query]);

      return {
        kind: query,
        updates: updatesAfter(query),
        page: await TrashDay.readPage(postgres, facts.block),
        ...(query === 'Select' && TrashDay.effectOf(await lab.atlas(), run)),
      };
    });

    advance(query, next, true);
  };

  const startOver = (): void => {
    server.leave();
    queriesSoFar = firstQueries;
    shown = start;
  };

  const work = async (): Promise<void> => {
    for (let next = presses[0]; next !== undefined; next = presses[0]) {
      presses = presses.slice(1);

      try {
        if (next === 'Start over') startOver();
        else await perform(next);
      } catch (error) {
        if (presses[0] === 'Start over') continue;

        presses = [];

        throw error;
      }
    }
  };

  const advanceFromRecording = (query: Query): boolean => {
    const next =
      task.isRunning || server.canStep() ? undefined : recordedAt(query, updatesAfter(query));

    if (next === undefined) return false;

    task.failure = undefined;
    advance(query, next, false);

    return true;
  };

  const press = (pressed: Press): void => {
    if (pressed !== 'Start over' && advanceFromRecording(pressed)) return;

    presses = pressed === 'Start over' ? [pressed] : [...presses, pressed];

    if (!task.isRunning) task.start(work);
  };
</script>

<div class="rounded-sign border-ink overflow-hidden border-2">
  <div class="border-rule bg-ground border-b px-5 py-4 sm:px-7">
    <div class="font-mono text-[0.9375rem] leading-relaxed font-bold">
      <p><Sql text={TrashDay.updateSql} />;</p>
      <p class="mt-1"><Sql text={TrashDay.selectSql} />;</p>
    </div>
    <div class="mt-4 flex flex-wrap items-center gap-2.5">
      <Button onPress={() => press('Update')}>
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
  </div>
  <div class="px-5 py-5 sm:px-7">
    <dl class="tabular flex flex-wrap gap-x-10 gap-y-2 text-[1.0625rem]">
      <div>
        <dt class="inline">Old versions of user {Format.count(TrashDay.user)} on the page:</dt>
        <dd class="inline font-bold">{page.oldVersions}</dd>
      </div>
      <div>
        <dt class="inline">Free space for a new row:</dt>
        <dd class="inline font-bold">{Format.count(page.freeBytes)}&nbsp;bytes</dd>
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
      isLive={shown.isLive}
      isRunning={task.isRunning}
      failure={task.failure}
    />
  </div>
</div>
