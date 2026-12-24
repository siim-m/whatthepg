<script lang="ts">
  import Chapter from '#lib/figures/Chapter.svelte';
  import Nearby from '#lib/figures/Nearby.svelte';
  import Prose from '#lib/figures/Prose.svelte';
  import Playground from './Playground.svelte';
</script>

<Chapter
  id="try"
  title="Try your own"
>
  <Prose>
    <p>
      The Postgres in this tab will run anything you give it. Write a query twice with one small
      difference, and see where the two part. A few more pairs to start with:
    </p>
  </Prose>
  <Nearby height={40}><Playground /></Nearby>
  <Prose>
    <details>
      <summary class="font-bold">What is in the shop</summary>
      <p class="mt-3">
        <code>users</code> has 10,000 rows: <code>id</code>, <code>name</code>, <code>email</code>,
        <code>country</code>, <code>city</code> and <code>joined_at</code>. The only index is the
        primary key.
      </p>
      <p class="mt-3">
        <code>orders</code> has 100,000 rows: <code>id</code>, <code>user_id</code>,
        <code>status</code>, <code>total</code> and <code>placed_at</code>. Every column but
        <code>total</code> has an index. You can create tables and indexes, change settings with
        <code>SET</code>, and load <code>pageinspect</code> or <code>pg_trgm</code>.
      </p>
    </details>
  </Prose>
</Chapter>
