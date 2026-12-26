<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import type { Experiment } from './Experiment.svelte.ts';

  const { demo }: { readonly demo: Experiment } = $props();
</script>

<div class="plate sql">
  <div class="plate-head">
    <strong>What changes</strong><span class="spacer"></span>
    <button
      onclick={() => (demo.panel = 'sample')}
      aria-label="Explore the sample shop"
    >
      <Icon
        name="db"
        size={16}
      />Sample shop<Icon
        name="right"
        size={14}
      />
    </button>
  </div>
  <div
    class="query-text"
    aria-label="Compare the same query with LIMIT 33 and LIMIT 34"
  >
    <div class="qrow">
      <span aria-hidden="true">1</span><code><b>SELECT</b> * <b>FROM</b> orders</code>
    </div>
    <div class="qrow">
      <span aria-hidden="true">2</span><code><b>WHERE</b> placed_at &gt;= <i>'2025-09-08'</i></code>
    </div>
    <div class="qrow">
      <span aria-hidden="true">3</span><code><b>ORDER BY</b> id</code>
    </div>
    <div class="qrow old">
      <span aria-hidden="true">−</span><code>LIMIT <em>33</em>;</code>
    </div>
    <div class="qrow new">
      <span aria-hidden="true">+</span><code>LIMIT <em>34</em>;</code>
    </div>
  </div>
</div>

<style>
  .query-text {
    padding: clamp(25px, 2.4vw, 43px) 0;
    color: var(--ink);
    font: 500 clamp(16px, 1.38vw, 21px)/2.02 var(--mono);
    letter-spacing: -0.55px;
    white-space: nowrap;
  }
  .qrow {
    display: flex;
    align-items: center;
    padding: 0 18px 0 0;
    border-left: 3px solid transparent;
  }
  .qrow > span {
    display: block;
    color: #798595;
    user-select: none;
    flex: none;
    width: clamp(52px, 4.8vw, 81px);
    text-align: center;
    font-size: 0.81em;
  }
  code {
    font: inherit;
  }
  b {
    color: #c6abff;
    font-weight: 510;
  }
  i {
    color: #f4cd94;
    font-style: normal;
  }
  .old,
  .new {
    background: color-mix(in srgb, currentColor 7%, transparent);
  }
  .old {
    color: var(--first);
    margin-top: 7px;
  }
  .new {
    color: var(--second);
  }
  .old > span,
  .new > span {
    color: inherit;
    font-weight: 640;
    font-size: 1em;
  }
  em {
    font-weight: 690;
    padding: 0.05em 0.26em;
    border-radius: 4px;
    font-style: normal;
    background: color-mix(in srgb, currentColor 16%, transparent);
  }

  @media (min-width: 921px) and (max-width: 1100px) {
    .query-text {
      font-size: 15.5px;
    }
    .qrow > span {
      width: 46px;
    }
  }
  @media (max-width: 920px) {
    .query-text {
      font-size: clamp(13.5px, 3.65vw, 19px);
      padding: 24px 0;
      letter-spacing: -0.35px;
    }
    .qrow > span {
      width: clamp(38px, 10vw, 62px);
    }
  }
  @media (max-width: 480px) {
    .query-text {
      padding: 18px 0;
      font-size: clamp(12.5px, 3.79vw, 17px);
      line-height: 2.08;
    }
    .qrow > span {
      width: 34px;
    }
    .qrow {
      padding-right: 7px;
    }
  }
  @media (max-width: 355px) {
    .query-text {
      letter-spacing: -0.55px;
    }
    .qrow > span {
      width: 27px;
    }
  }
</style>
