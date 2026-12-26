<script lang="ts">
  import Dialog from '#lib/controls/Dialog.svelte';

  const { close }: { readonly close: () => void } = $props();
</script>

<Dialog
  isOpen
  isSnug
  onClose={close}
>
  {#snippet title()}How can a web page run Postgres?{/snippet}
  <article>
    <p>
      We took the source code of Postgres 19.0 and built a version your browser can run. We added a
      recorder along the way. It can tell us which functions ran, which choices they made and some
      of the values they used.
    </p>
    <h3>What’s a function call?</h3>
    <p>
      Think of a function as a little job, like comparing two numbers. Each time Postgres asks it to
      do that job, that’s one call. A function can call other functions. That’s why the marks in the
      diagrams stack up.
    </p>
    <h3>Where did the data come from?</h3>
    <p>
      It’s a made-up shop. A script created 10,000 customers and 100,000 orders, one every nine
      minutes. The orders have whole numbers for IDs and an index for finding them. Different
      tables, indexes or data can give you a different plan.
    </p>
    <h3>What am I watching?</h3>
    <p>
      The examples start with a saved run. When you run SQL here, this tab downloads Postgres and a
      copy of the shop, about 9 MB together. Your SQL stays in this tab. We run the example lookups
      before recording so you can follow the order lookup without also watching Postgres load its
      own table definitions. The replay starts after the query finishes.
    </p>
    <h3>How do I read the debugger?</h3>
    <p>
      Drag across the coloured bars to move through a run. The taller the stack, the more functions
      are inside one another. Choose <strong>Highlights</strong> for selected moments,
      <strong>This function</strong> to stay in one function or <strong>Every step</strong> to
      follow the calls it makes too.
    </p>
    <h3>Does it show every line?</h3>
    <p>
      No. A step can cover several lines. We count repeated calls, but skip many of them in the
      replay so a large query can fit on a phone. The diagrams follow the order of the recorded
      steps. A wider mark means more steps. It doesn’t tell you how long they took.
    </p>
    <footer>
      <a
        href="postgresql-license.txt"
        target="_blank"
        rel="noreferrer"
      >
        PostgreSQL licence
      </a>
      ·
      <a
        href="third-party-licenses.txt"
        target="_blank"
        rel="noreferrer"
      >
        Other licences
      </a>
    </footer>
  </article>
</Dialog>

<style>
  article {
    font: 400 17px/1.53 var(--font-sans);
    max-width: 44rem;
    margin: 0 auto;
    overflow-y: auto;
    padding: 1.6rem clamp(1.2rem, 4vw, 2.4rem);
  }
  h3 {
    margin: 1.3rem 0 0.28rem;
    font-size: 1.2rem;
    font-weight: 700;
  }
  footer {
    margin-top: 1.5rem;
    font-size: 0.95rem;
    color: #656c7d;
  }
  a {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
</style>
