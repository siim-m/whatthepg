<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import { moreQuirkPresets } from '#lib/debugger/Experiments.ts';
  import Metadata from '#lib/guide/Metadata.svelte';
  import { brand, tagline } from '#lib/guide/Site.ts';
  import TopBar from '#lib/guide/TopBar.svelte';

  const { data } = $props();
  let ready = $state(false);

  onMount(() => {
    ready = true;
  });
</script>

<Metadata
  address={data.address}
  path=""
  title={brand + ' · Trace a query through PostgreSQL'}
  description={tagline}
/>

<div
  class="studio site-page"
  data-ready={ready ? '' : undefined}
>
  <TopBar current="home" />

  <main>
    <section class="hero">
      <div class="hero-copy">
        <h1 tabindex="-1">What the <span>PG?</span></h1>
        <p>{tagline}</p>
      </div>
      <div class="hero-actions">
        <a
          class="cta"
          href="trace"
        >
          Open SQL Tracer
          <Icon
            name="arrow"
            size={17}
          />
        </a>
      </div>
    </section>

    <section
      class="stories"
      aria-label="Featured PostgreSQL mysteries"
    >
      <div class="grid">
        {#each data.cards as card (card.slug)}
          <a
            class="card"
            href={card.slug}
          >
            <div class="card-head">
              <h2>{card.question}</h2>
              <span
                class="go"
                aria-hidden="true"
              >
                <Icon
                  name="arrow"
                  size={17}
                />
              </span>
            </div>
            <code class="sql-hint">{card.sqlLabel}</code>
            <div class="metrics">
              <div>
                <span class="m-label">{card.metricA.label}</span>
                <strong class={card.metricA.slow ? 'tag-warn' : ''}>{card.metricA.value}</strong>
              </div>
              <div>
                <span class="m-label">{card.metricB.label}</span>
                <strong class={card.metricB.slow ? 'tag-warn' : ''}>{card.metricB.value}</strong>
              </div>
            </div>
            <div class="receipt">
              <div class="receipt-loc">{card.receipt.file}:{card.receipt.line}</div>
              <code class="receipt-code">{card.receipt.code}</code>
              <div class="receipt-vals">
                <code class="tag-a">{card.receipt.valueA}</code>
                <span aria-hidden="true">→</span>
                <code class="tag-b">{card.receipt.valueB}</code>
              </div>
            </div>
          </a>
        {/each}
      </div>
    </section>

    <section class="launchpad">
      <div class="launch-head">
        <h2>More Postgres quirks</h2>
        <a
          class="cta-secondary"
          href="trace?mode=single"
        >
          Write your own SQL
          <Icon
            name="arrow"
            size={15}
          />
        </a>
      </div>
      <div class="quirks">
        {#each moreQuirkPresets as quirk (quirk.key)}
          <a
            class="quirk"
            href={'trace?preset=' + quirk.key}
          >
            {quirk.name}
          </a>
        {/each}
      </div>
    </section>

    <footer>
      <a href="how-it-works">How it works</a>
      <a href="how-it-works#shop">Sample data</a>
      <a href="how-it-works#verification">Verification</a>
      <a href="how-it-works#licenses">Licenses</a>
    </footer>
  </main>
</div>

<style>
  main {
    width: min(100%, 1320px);
    padding: clamp(14px, 2vh, 24px) var(--outer) 24px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: clamp(14px, 1.9vh, 22px);
  }
  .hero {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px 32px;
    flex-wrap: wrap;
  }
  .hero-copy {
    max-width: 68ch;
  }
  h1 {
    font-size: clamp(34px, 3.8vw, 50px);
    font-weight: 700;
    line-height: 0.98;
    letter-spacing: -0.055em;
  }
  h1 span {
    color: var(--accent);
  }
  .hero-copy p {
    color: var(--body-text);
    font-size: clamp(15px, 1.2vw, 17.5px);
    line-height: 1.4;
    letter-spacing: -0.22px;
    margin-top: 6px;
    max-width: 56ch;
  }
  .hero-actions {
    flex: none;
    padding-bottom: 2px;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .card {
    display: flex;
    flex-direction: column;
    background: var(--shade);
    border: 1px solid var(--stroke);
    border-radius: 12px;
    padding: 15px 18px 0;
    text-decoration: none;
    color: var(--ink);
    overflow: clip;
    transition:
      border-color 0.14s,
      background 0.14s;
  }
  .card:hover,
  .card:focus-visible {
    border-color: var(--accent);
    background: #151a21;
  }
  .card:hover .go {
    color: var(--accent);
    transform: translateX(3px);
  }
  .card-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }
  .go {
    color: var(--soft);
    flex: none;
    margin-top: 3px;
    transition:
      transform 0.14s,
      color 0.14s;
  }
  .card h2 {
    font-size: clamp(18px, 1.42vw, 20.5px);
    font-weight: 630;
    line-height: 1.2;
    letter-spacing: -0.03em;
    text-wrap: pretty;
  }
  .sql-hint {
    margin-top: 5px;
    font-size: 12.5px;
    color: var(--soft);
    overflow-wrap: anywhere;
  }
  .metrics {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-top: 10px;
    padding-top: 9px;
    border-top: 1px solid var(--hair);
  }
  .metrics div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .m-label {
    font-size: 12px;
    color: var(--soft);
  }
  .metrics strong {
    font: 600 14px/1.3 var(--mono);
    letter-spacing: -0.35px;
    color: var(--ink);
  }
  .metrics strong.tag-warn {
    color: var(--warn);
  }

  .receipt {
    margin: 10px -18px 0;
    padding: 10px 18px 11px;
    background: var(--base);
    border-top: 1px solid var(--hair);
    display: flex;
    flex-direction: column;
    gap: 3px;
    margin-top: auto;
  }
  .card .metrics {
    margin-bottom: 10px;
  }
  .receipt-loc {
    font: 500 12px var(--mono);
    color: var(--soft);
  }
  .receipt-code {
    font-size: 13.5px;
    line-height: 1.38;
    color: var(--ink);
    overflow-wrap: anywhere;
  }
  .receipt-vals {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 13px;
    font-weight: 600;
    color: var(--soft);
    margin-top: 1px;
  }

  .launchpad {
    border-top: 1px solid var(--rule);
    padding-top: 16px;
    display: flex;
    flex-direction: column;
    gap: 11px;
  }
  .launch-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px 24px;
    flex-wrap: wrap;
  }
  .launch-head h2 {
    font-size: 18px;
    font-weight: 640;
    letter-spacing: -0.03em;
  }
  .quirks {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .quirk {
    display: inline-flex;
    align-items: center;
    min-height: 34px;
    padding: 0 12px;
    border-radius: 7px;
    background: var(--surface);
    border: 1px solid var(--stroke);
    color: var(--body-text);
    font-size: 13.5px;
    font-weight: 520;
    text-decoration: none;
    transition:
      border-color 0.12s,
      color 0.12s,
      background 0.12s;
  }
  .quirk:hover {
    border-color: var(--accent);
    color: var(--ink);
    background: var(--raised);
  }

  footer {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 24px;
    border-top: 1px solid var(--hair);
    padding-top: 10px;
    font-size: 13.5px;
    color: var(--soft);
  }
  footer a {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
    text-decoration: none;
    color: inherit;
  }
  footer a:hover {
    color: var(--accent);
  }

  @media (max-width: 880px) {
    .grid {
      grid-template-columns: minmax(0, 1fr);
    }
    .hero {
      align-items: flex-start;
    }
  }
  @media (max-width: 560px) {
    main {
      padding-top: 24px;
      gap: 24px;
    }
    .card {
      padding: 18px 16px 0;
    }
    .receipt {
      margin-inline: -16px;
      padding: 12px 16px 14px;
    }
    .metrics {
      grid-template-columns: minmax(0, 1fr);
      gap: 9px;
    }
    .metrics div {
      flex-direction: row;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
    }
    .receipt-code {
      font-size: 12.5px;
    }
  }
</style>
