<script lang="ts">
  import '../app.css';
  import Switcher from '#lib/prototypes/Switcher.svelte';

  const { children } = $props();

  const isComparing = import.meta.env['VITE_COMPARE'] === '1';
</script>

{#if isComparing}<Switcher />{/if}
{@render children()}
