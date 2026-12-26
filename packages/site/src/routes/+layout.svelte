<script lang="ts">
  import '../app.css';
  import { browser } from '$app/env';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onDestroy, untrack } from 'svelte';
  import { Lab, setLab } from '#lib/data/Lab.svelte.ts';
  import { Guide, setGuide } from '#lib/guide/Guide.ts';
  import '#lib/debugger/theme.css';
  import '#lib/limit/limit.css';

  const { data, children } = $props();
  const lab = new Lab();

  setLab(lab);

  const guide = untrack(
    () =>
      new Guide(lab, data.shop, data.lookup, {
        push(position) {
          void goto(page.url.href, {
            shallow: true,
            state: { lesson: position, opened: performance.timeOrigin },
          });
        },
        back(distance) {
          window.history.go(-distance);
        },
        openEditor() {
          void goto('sql', { state: { fromExample: true } });
        },
      })
  );

  setGuide(guide);

  if (browser) onDestroy(lab.dispose);
</script>

{@render children()}
