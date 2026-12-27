<script lang="ts">
  import TopBar from '#lib/guide/TopBar.svelte';
</script>

<div class="studio site-page">
  <TopBar current="home" />
  <main>
    <h1>Page not found</h1>
    <p>That page does not exist or could not load.</p>
    <div class="actions">
      <a
        class="cta"
        href="./"
      >
        All stories
      </a>
      <button
        class="cta-secondary"
        onclick={() => location.reload()}
      >
        Reload
      </button>
    </div>
  </main>
</div>

<style>
  main {
    width: min(100%, 640px);
    margin: 0 auto;
    padding: clamp(48px, 10vh, 96px) var(--outer);
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  h1 {
    font-size: clamp(32px, 4vw, 46px);
    font-weight: 680;
    letter-spacing: -0.04em;
    line-height: 1.08;
  }
  p {
    font-size: 17px;
    line-height: 1.55;
    color: var(--muted);
  }
  .actions {
    display: flex;
    gap: 10px;
    margin-top: 8px;
    flex-wrap: wrap;
  }
</style>
