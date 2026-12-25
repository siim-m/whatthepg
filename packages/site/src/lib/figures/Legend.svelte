<!-- @component What the colours of a figure stand for. -->
<script lang="ts">
  type Ink = 'blue' | 'orange' | 'muted' | 'quiet' | 'ink';

  interface Props {
    readonly entries: ReadonlyArray<readonly [ink: Ink, meaning: string]>;
  }

  const { entries }: Props = $props();
</script>

<ul class="text-label mt-3 flex flex-wrap gap-x-3 sm:gap-x-5">
  {#each entries as [ink, meaning] (ink)}
    <li>
      <span
        class="mr-[0.4375rem] inline-block size-[0.6875rem]"
        style:background="var(--color-{ink})"
      ></span
      >{meaning}
    </li>
  {/each}
</ul>
