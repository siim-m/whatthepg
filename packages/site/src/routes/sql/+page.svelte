<script lang="ts">
  import Metadata from '#lib/guide/Metadata.svelte';
  import Walkthrough from '#lib/limit/Walkthrough.svelte';

  const { data } = $props();
</script>

<Metadata
  path="sql"
  address={data.address}
  title="PostgreSQL in your browser · What the PG?"
  description="Write SQL, create tables and explore the PostgreSQL source code that ran. Try a sample shop or start with an empty database."
/>
<Walkthrough
  name="sql"
  verification={data.verification}
/>
