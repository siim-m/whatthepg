<script lang="ts">
  import '../app.css';
  import { browser } from '$app/env';
  import { onDestroy } from 'svelte';
  import { Lab, setLab } from '#lib/data/Lab.svelte.ts';
  import { SiteSession, setSession } from '#lib/guide/Session.svelte.ts';
  import '#lib/debugger/theme.css';
  import '#lib/guide/story.css';

  const { children } = $props();
  const lab = new Lab();
  const session = new SiteSession(lab);

  setLab(lab);

  setSession(session);

  if (browser) onDestroy(lab.dispose);
</script>

{@render children()}
