<script lang="ts">
  import '../app.css';
  import { browser } from '$app/env';
  import { onDestroy } from 'svelte';
  import { Lab } from '#lib/data/Lab.svelte.ts';
  import { AppState, setAppState } from '#lib/site/AppState.svelte.ts';
  import '#lib/tracer/theme.css';
  import '#lib/stories/story.css';

  const { children } = $props();
  const lab = new Lab();
  const session = new AppState(lab);

  setAppState(session);

  if (browser) onDestroy(lab.dispose);
</script>

{@render children()}
