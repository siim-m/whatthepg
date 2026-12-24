<!-- @component SQL in which a line never ends inside a value, such as a date. -->
<script lang="ts">
  const { text }: { readonly text: string } = $props();

  const pieces = $derived(text.split(/('[^']*')/u));
</script>

{#each pieces as piece, index (index)}
  <span class={[index % 2 === 1 && 'whitespace-nowrap']}>{piece}</span>
{/each}
