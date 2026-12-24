<!-- @component An error or a notice, with what Postgres adds to it and the place in the statement it points at. -->
<script lang="ts">
  import type { Notice } from '@wyq/trace/Wire';
  import { excerptAt } from './Excerpt.ts';

  interface Props {
    readonly notice: Notice;
    readonly sql: string;
  }

  const { notice, sql }: Props = $props();

  const excerpt = $derived(
    notice.position === undefined ? undefined : excerptAt(sql, notice.position)
  );
</script>

{#if excerpt !== undefined}
  <p class="mt-2 font-mono text-[0.8125rem] wrap-anywhere whitespace-pre-wrap">
    {excerpt.before}{#if excerpt.word === ''}
      <span class="bg-orange-wash px-1">&nbsp;</span>
    {:else}
      <mark class="bg-orange-wash text-orange-deep font-bold">{excerpt.word}</mark>
    {/if}{excerpt.after}
  </p>
{/if}
{#if notice.detail !== undefined}
  <p class="text-label mt-2 wrap-anywhere whitespace-pre-wrap">Detail: {notice.detail}</p>
{/if}
{#if notice.hint !== undefined}
  <p class="text-label mt-2 wrap-anywhere whitespace-pre-wrap">Hint: {notice.hint}</p>
{/if}
