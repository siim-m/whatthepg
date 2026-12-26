<script lang="ts">
  import '../app.css';
  import Switcher from '#lib/prototypes/Switcher.svelte';

  const { children } = $props();
</script>

<Switcher />
{@render children()}
