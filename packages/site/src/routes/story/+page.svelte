<script lang="ts">
  import Page from '#lib/prototypes/Page.svelte';
  import { storiesOf } from '#lib/prototypes/Stories.ts';
  import StoryPage from '#lib/prototypes/StoryPage.svelte';

  const { data } = $props();
</script>

<Page title="One row more, and Postgres gets faster">
  <StoryPage
    stories={storiesOf(data.summary)}
    summary={data.summary}
    check={data.check}
    replay={data.replay}
  />
</Page>
