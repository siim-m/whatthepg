<script lang="ts">
  import GuessPage from '#lib/prototypes/GuessPage.svelte';
  import Page from '#lib/prototypes/Page.svelte';
  import { storiesOf } from '#lib/prototypes/Stories.ts';

  const { data } = $props();
</script>

<Page title="Guess what Postgres does">
  <GuessPage
    stories={storiesOf(data.summary)}
    limit={data.summary.limit}
  />
</Page>
