<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import Metadata from '#lib/guide/Metadata.svelte';
  import { brand, tagline } from '#lib/guide/Site.ts';
  import TopBar from '#lib/guide/TopBar.svelte';

  const { data } = $props();
  let ready = $state(false);

  onMount(() => {
    ready = true;
  });

  const extraQuirks = [
    { key: 'lookup', label: '42 vs 42.0' },
    { key: 'bigint', label: 'Max bigint + 1' },
    { key: 'ninth-value', label: '8 vs 9 IN values' },
    { key: 'cte', label: 'Dead-branch CTE' },
    { key: 'work-mem', label: '1 KB short of work_mem' },
    { key: 'index-only', label: 'Almost index-only' },
    { key: 'hot-update', label: 'Four indexes or none' },
  ] as const;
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
            <div class="card-top">
              <span class="card-name">{card.title}</span>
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
            <h2>{card.question}</h2>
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
        <h2>Trace your own SQL</h2>
        <a
          class="cta-secondary"
          href="trace?mode=scratch&empty=1"
        >
          Start empty
          <Icon
            name="arrow"
            size={15}
          />
        </a>
      </div>
      <div class="quirks">
        {#each extraQuirks as quirk (quirk.key)}
          <a
            class="quirk"
            href={'trace?preset=' + quirk.key}
          >
            {quirk.label}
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
    padding: clamp(22px, 3.2vh, 36px) var(--outer) 40px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: clamp(20px, 2.8vh, 32px);
  }
  .hero {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px 36px;
    flex-wrap: wrap;
  }
  .hero-copy {
    max-width: 68ch;
  }
  h1 {
    font-size: clamp(40px, 4.4vw, 62px);
    font-weight: 700;
    line-height: 0.98;
    letter-spacing: -0.055em;
  }
  h1 span {
    color: var(--accent);
  }
  .hero-copy p {
    color: var(--body-text);
    font-size: clamp(16px, 1.32vw, 19px);
    line-height: 1.44;
    letter-spacing: -0.22px;
    margin-top: 9px;
    max-width: 56ch;
  }
  .hero-actions {
    flex: none;
    padding-bottom: 4px;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 15px;
  }
  .card {
    display: flex;
    flex-direction: column;
    background: var(--shade);
    border: 1px solid var(--stroke);
    border-radius: 12px;
    padding: 18px 22px 0;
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
  .card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 7px;
  }
  .card-name {
    font-size: 13px;
    font-weight: 600;
    color: var(--muted);
    letter-spacing: -0.1px;
  }
  .go {
    color: var(--soft);
    transition:
      transform 0.14s,
      color 0.14s;
  }
  .card h2 {
    font-size: clamp(19px, 1.52vw, 22px);
    font-weight: 630;
    line-height: 1.2;
    letter-spacing: -0.03em;
    text-wrap: pretty;
  }
  .sql-hint {
    margin-top: 7px;
    font-size: 12.5px;
    color: var(--soft);
    overflow-wrap: anywhere;
  }
  .metrics {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-top: 13px;
    padding-top: 11px;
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
    margin: 13px -22px 0;
    padding: 12px 22px 13px 19px;
    background: var(--base);
    border-top: 1px solid var(--hair);
    border-left: 3px solid var(--gold);
    display: flex;
    flex-direction: column;
    gap: 5px;
    margin-top: auto;
  }
  .card .metrics {
    margin-bottom: 13px;
  }
  .receipt-loc {
    font: 500 12px var(--mono);
    color: var(--soft);
  }
  .receipt-code {
    font-size: 13.5px;
    line-height: 1.4;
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
    margin-top: 2px;
  }

  .launchpad {
    border-top: 1px solid var(--rule);
    padding-top: 26px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .launch-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px 28px;
    flex-wrap: wrap;
  }
  .launch-head h2 {
    font-size: 21px;
    font-weight: 640;
    letter-spacing: -0.03em;
  }
  .quirks {
    display: flex;
    flex-wrap: wrap;
    gap: 9px;
  }
  .quirk {
    display: inline-flex;
    align-items: center;
    min-height: 38px;
    padding: 0 14px;
    border-radius: 7px;
    background: var(--surface);
    border: 1px solid var(--stroke);
    color: var(--body-text);
    font-size: 14px;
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
    gap: 8px 26px;
    border-top: 1px solid var(--hair);
    padding-top: 18px;
    font-size: 14px;
    color: var(--soft);
  }
  footer a {
    display: inline-flex;
    align-items: center;
    min-height: 36px;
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
      padding: 12px 16px 14px 13px;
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
