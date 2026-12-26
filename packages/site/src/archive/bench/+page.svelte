<script lang="ts">
  import BenchPage from '#lib/prototypes/BenchPage.svelte';
  import Page from '#lib/prototypes/Page.svelte';
  import { storiesOf } from '#lib/prototypes/Stories.ts';

  const { data } = $props();
</script>

<Page title="Two queries, one small difference">
  <BenchPage
    stories={storiesOf(data.summary)}
    limit={data.summary.limit}
  />
</Page>
