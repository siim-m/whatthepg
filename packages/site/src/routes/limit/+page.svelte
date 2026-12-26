<script lang="ts">
  import Metadata from '#lib/guide/Metadata.svelte';
  import Walkthrough from '#lib/limit/Walkthrough.svelte';

  const { data } = $props();
</script>

<Metadata
  path="limit"
  address={data.address}
  title="Why LIMIT 34 can be faster than LIMIT 33 in PostgreSQL · What the PG?"
  description="Run two SQL queries, see which index PostgreSQL chooses and check why asking for one more row can save thousands of reads."
/>
<Walkthrough
  name="limit"
  verification={data.verification}
/>
