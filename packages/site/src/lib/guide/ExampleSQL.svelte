<script lang="ts">
  const { sql }: { readonly sql: string } = $props();
</script>

<code class="query">
  {#each sql.split(/(SELECT|FROM|WHERE|ORDER BY|LIMIT|'[^']+'|\d+)/gu) as part, i (i)}
    {#if part.startsWith("'")}
      <i>{part}</i>
    {:else if /^\d/u.test(part)}
      <strong>{part}</strong>
    {:else if i % 2}
      <b>{part}</b>
    {:else}
      {part}
    {/if}
  {/each}
</code>

<style>
  .query {
    display: block;
    white-space: pre;
    font: 500 var(--sql-size, 17px)/1.78 var(--mono);
    color: var(--ink);
    letter-spacing: -0.4px;
    overflow: auto;
  }
  b {
    color: var(--keyword);
    font-weight: 550;
  }
  i {
    color: var(--gold);
    font-style: normal;
  }
  strong {
    color: var(--accent);
    font-weight: 650;
  }
  @media (max-width: 600px) {
    .query {
      font-size: clamp(12.5px, 3.65vw, 16px);
    }
  }
</style>
