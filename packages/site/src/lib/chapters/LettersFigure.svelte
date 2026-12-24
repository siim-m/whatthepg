<!-- @component A thousand notes of one length, and the wall of pages it takes to hold them. -->
<script lang="ts">
  import Button from '#lib/controls/Button.svelte';
  import Slider from '#lib/controls/Slider.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import * as Format from '#lib/figures/Format.ts';
  import Provenance from '#lib/figures/Provenance.svelte';
  import { strict } from '#lib/run/Strict.ts';
  import { Task } from '#lib/run/Task.svelte.ts';
  import LettersWall from './LettersWall.svelte';
  import * as OneLetter from './OneLetter.ts';

  const lab = getLab();
  const facts = await lab.facts('letters', OneLetter.Facts);
  const task = new Task();

  let length = $state(facts.lastWhole);
  let content = $state<OneLetter.Content>('repeated');
  let measured = $state.raw<OneLetter.Point>();

  const settleAfter = 60;

  const nearest = $derived(
    facts.points
      .filter((point) => point.content === content)
      .reduce((best, point) =>
        Math.abs(point.length - length) < Math.abs(best.length - length) ? point : best
      )
  );

  const isLive = $derived(measured?.length === length && measured.content === content);
  const point = $derived(isLive && measured !== undefined ? measured : nearest);
  const ink = $derived(length > facts.lastWhole ? 'orange' : 'blue');

  const show = (wantedLength: number, wantedContent: OneLetter.Content): void => {
    length = wantedLength;
    content = wantedContent;

    if (lab.engine._tag !== 'Ready') return;

    task.start(async () => {
      measured = await OneLetter.measureAt(
        await lab.atlas(),
        strict(lab),
        wantedLength,
        wantedContent
      );
    }, settleAfter);
  };
</script>

<div class="rounded-sign border-ink border-2 p-5 sm:p-7">
  <p class="tabular text-[1.375rem] font-extrabold sm:text-[1.75rem]">
    {Format.plural(length, 'letter', 'letters')} in each note
  </p>
  <Slider
    label="Letters in each note"
    min={1}
    max={OneLetter.maxLength}
    value={length}
    text={Format.plural(length, 'letter', 'letters')}
    {ink}
    onSlide={(value) => show(value, content)}
  />
  <div class="mt-2 flex flex-wrap items-center justify-between gap-x-8 gap-y-2.5">
    <div class="flex flex-wrap gap-2.5">
      <Button
        isDisabled={length === 1}
        onPress={() => show(length - 1, content)}
      >
        One less
      </Button>
      <Button
        isPrimary
        isDisabled={length === OneLetter.maxLength}
        onPress={() => show(length + 1, content)}
      >
        One more letter
      </Button>
    </div>
    <div class="flex flex-wrap gap-2.5">
      <Button
        isPressed={content === 'repeated'}
        onPress={() => show(length, 'repeated')}
      >
        The letter x
      </Button>
      <Button
        isPressed={content === 'random'}
        onPress={() => show(length, 'random')}
      >
        Random letters
      </Button>
    </div>
  </div>
  <div class="tabular mt-8 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
    <p class="text-[1.0625rem] font-semibold">
      {Format.count(OneLetter.noteCount)} notes of
      {Format.plural(point.length, 'letter', 'letters')} take
      {Format.plural(point.pages, 'page', 'pages')}{point.sidePages > 0
        ? `, and ${Format.count(point.sidePages)} more in a side table`
        : ''}
    </p>
    <p class="text-[1.0625rem]">
      Row size:
      <span class="font-mono font-bold">
        {Format.count(point.rowBytes)} &gt; {Format.count(OneLetter.threshold)} is
        {point.rowBytes > OneLetter.threshold}
      </span>
    </p>
  </div>
  <LettersWall
    {point}
    {ink}
  />
  <Provenance
    {isLive}
    isRunning={task.isRunning}
    failure={task.failure}
  />
</div>
