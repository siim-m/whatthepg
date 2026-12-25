<!-- @component What is left of the page when its own scripts could not load, or this browser could not read them. -->
<script lang="ts">
  import Button from '#lib/controls/Button.svelte';
</script>

<main class="column text-body py-16">
  <h1 class="text-[2.25rem] leading-tight font-extrabold">This page could not start</h1>
  <p class="mt-4 mb-6">
    Reload it to try again. If that doesn’t help, your browser may be too old for it.
  </p>
  <Button
    isPrimary
    onPress={() => location.reload()}
  >
    Reload
  </Button>
</main>
