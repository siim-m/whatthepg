<script lang="ts">
  import Metadata from '#lib/guide/Metadata.svelte';
  import Walkthrough from '#lib/limit/Walkthrough.svelte';

  const { data } = $props();
</script>

<Metadata
  path="lookup"
  address={data.address}
  title="Why PostgreSQL treats 42 and 42.0 differently · What the PG?"
  description="Look up the same order with an integer and a decimal. See the difference in the query plan and find the type conversion in PostgreSQL."
/>
<Walkthrough
  name="lookup"
  verification={data.verification}
/>
