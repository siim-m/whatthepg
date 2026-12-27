<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import type { Topic } from './Verification.ts';

  const { topic }: { readonly topic: Topic } = $props();
</script>

<article>
  {#if topic === 'time'}
    <p>
      Recording every C step adds work. In <strong>Compare</strong> mode, we time each query with
      the recorder off (taking the median of three runs after two warm-ups when comparing a preset),
      then record a separate run to capture the C trace.
    </p>
    <p>
      In <strong>Single query</strong> mode, your script runs once so writes never repeat; the shown
      time includes recording the last statement. Browser clocks round short times and don’t predict
      production latency.
    </p>
    <a href="how-it-works#timing">
      Full timing &amp; verification details
      <Icon
        name="arrow"
        size={15}
      />
    </a>
  {:else}
    <p>
      Read the graph left to right. Each strip is a recorded C function call; strips above it are
      calls it made. <strong>Width counts recorded events</strong>, not wall-clock time. Drag across
      the graph to scrub to any event.
    </p>
    <p>
      <strong>Prev / Next</strong> steps through highlights.
      <strong>Previous / Next line</strong> steps within the current call. A <code>~</code> marks
      the last matched line when an event has no line of its own, and repeated loops are condensed
      after 24 visits.
    </p>
    <a href="how-it-works#recording">
      How recording &amp; verification work
      <Icon
        name="arrow"
        size={15}
      />
    </a>
  {/if}
</article>

<style>
  article {
    padding: 18px 22px 22px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  p {
    font-size: 14.5px;
    line-height: 1.55;
    color: var(--muted);
  }
  strong {
    color: var(--ink);
    font-weight: 600;
  }
  code {
    color: var(--gold);
    font-size: 0.9em;
  }
  a {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
    font-size: 14px;
    font-weight: 560;
    color: var(--accent);
    text-decoration: none;
    align-self: flex-start;
  }
  a:hover {
    text-decoration: underline;
  }
</style>
