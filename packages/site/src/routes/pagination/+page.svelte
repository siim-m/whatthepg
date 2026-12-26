<script lang="ts">
  import Metadata from '#lib/guide/Metadata.svelte';
  import Walkthrough from '#lib/limit/Walkthrough.svelte';

  const { data } = $props();
</script>

<Metadata
  path="pagination"
  address={data.address}
  title="Why rows repeat across pages in PostgreSQL · What the PG?"
  description="Run two pages of SQL results with LIMIT and OFFSET. See how a tie in ORDER BY can repeat rows, then add a unique tie breaker."
/>
<Walkthrough
  name="pages"
  verification={data.verification}
/>
