<script lang="ts">
  import Debugger from '#lib/debugger/Debugger.svelte';
  import Page from '#lib/prototypes/Page.svelte';

  const { data } = $props();
</script>

<Page title="Watch your query · Postgres debugger">
  <Debugger verification={data.verification} />
</Page>
