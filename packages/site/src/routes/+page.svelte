<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import ExampleSQL from '#lib/guide/ExampleSQL.svelte';
  import Metadata from '#lib/guide/Metadata.svelte';
  import Preview from '#lib/guide/Preview.svelte';
  import { brand, tagline } from '#lib/guide/Site.ts';
  import Walkthrough from '#lib/limit/Walkthrough.svelte';

  const { data } = $props();
  let position = $state(0);

  const examples = [
    {
      href: 'limit',
      question: 'Can asking for one more row make a query faster?',
      sql: 'LIMIT',
      before: '33',
      after: '34',
    },
    {
      href: 'lookup',
      question: 'Can a decimal point change a lookup?',
      sql: 'WHERE id =',
      before: '42',
      after: '42.0',
    },
    {
      href: 'pagination',
      question: 'Why does the same person appear on two pages?',
      sql: 'OFFSET',
      before: '0',
      after: '10',
    },
  ];
</script>

<Metadata
  address={data.address}
  path=""
  title={brand + ' · Trace a query through PostgreSQL'}
  description={tagline}
/>
<Walkthrough
  name="home"
  verification={data.verification}
>
  {#snippet children(demo)}
    <main>
      <div class="intro">
        <h1 tabindex="-1">What the <span>PG?</span></h1>
        <p>{tagline}</p>
        <div class="sql">
          <ExampleSQL sql={data.previews[demo.side].sql} />
        </div>
        <div class="run">
          {#if demo.stage && !demo.openingExample}
            <div
              class="busy"
              role="status"
            >
              <span class="spinner"></span>{demo.progress}
              <button
                class="quiet"
                onclick={demo.stop}
              >
                Stop
              </button>
            </div>
          {:else}
            <button
              class="big-action"
              onclick={() => demo.compare()}
              disabled={demo.busy}
            >
              Run both queries
              <Icon
                name="arrow"
                size={18}
              />
            </button>
            <div class="local">
              <button
                onclick={() => (demo.panel = 'query')}
                disabled={demo.busy}
              >
                View SQL
                <Icon
                  name="code"
                  size={14}
                />
              </button>
              <span>LIMIT 33 vs 34</span>
              {#if demo.lab.engine._tag === 'Asleep'}
                <span>9 MB on first run</span>
              {:else}
                <span>Runs in this tab</span>
              {/if}
            </div>
          {/if}
        </div>
        {#if demo.error && !demo.openingExample}
          <p
            class="alert"
            role="alert"
          >
            {demo.error}
          </p>
          {#if demo.offerExample}
            <button
              class="text-link"
              onclick={() => demo.compare(true)}
            >
              Use the recorded example
            </button>
          {/if}
        {/if}
      </div>
      <div class="detail">
        <Preview
          {demo}
          runs={data.previews}
          bind:position
        />
      </div>
      <section class="examples-area">
        <h2>Try an experiment</h2>
        <div class="examples">
          {#each examples as example (example.href)}
            <a
              class="example"
              href={example.href}
            >
              <h3>{example.question}</h3>
              <code>
                {example.sql} <span class="first">{example.before}</span>
                <Icon
                  name="arrow"
                  size={16}
                />
                <span class="second">{example.after}</span>
              </code>
              <span class="go">
                <Icon
                  name="right"
                  size={23}
                />
              </span>
            </a>
          {/each}
        </div>
        <div class="own">
          Have a query in mind?
          <a href="sql">
            Write your own SQL
            <Icon
              name="arrow"
              size={17}
            />
          </a>
        </div>
      </section>

      <footer>
        <a href="how-it-works#shop">Where the data comes from</a>
        <a href="how-it-works#verification">How we checked the results</a>
        <a href="how-it-works#licenses">Licenses</a>
      </footer>
    </main>
  {/snippet}
</Walkthrough>

<style>
  main {
    width: min(100%, 1440px);
    padding: clamp(42px, 7vh, 85px) var(--outer) 34px;
    margin: auto;
    display: grid;
    grid-template-columns: minmax(0, 0.83fr) minmax(0, 1.17fr);
    gap: clamp(39px, 6.7vh, 82px) clamp(36px, 5.2vw, 94px);
    grid-template-areas: 'intro detail' 'list list' 'footer footer';
    align-items: center;
  }
  .intro {
    grid-area: intro;
    min-width: 0;
  }
  .detail {
    grid-area: detail;
    min-width: 0;
  }
  h1 {
    font-size: clamp(54px, 5.6vw, 84px);
    font-weight: 690;
    line-height: 1;
    letter-spacing: -0.063em;
    text-wrap: balance;
  }
  h1 span {
    color: var(--accent);
  }
  .intro > p:not(.alert) {
    color: var(--body-text);
    font-size: clamp(19px, 1.63vw, 25px);
    line-height: 1.45;
    letter-spacing: -0.38px;
    margin-top: 16px;
    max-width: 38ch;
    text-wrap: pretty;
  }
  .sql {
    margin: clamp(22px, 3.8vh, 38px) 0 0;
    padding-left: 22px;
    border-left: 2px solid var(--rule);
    --sql-size: clamp(16px, 1.3vw, 20px);
  }
  .run {
    display: flex;
    align-items: center;
    gap: 12px 19px;
    margin-top: clamp(24px, 4vh, 40px);
    min-height: 50px;
  }
  .local {
    color: var(--muted);
    font-size: 14px;
    line-height: 1.36;
    letter-spacing: -0.2px;
  }
  .local span {
    display: block;
  }
  .local button {
    display: none;
  }
  .alert {
    margin-top: 13px;
  }
  .examples-area {
    grid-area: list;
  }
  h2 {
    font-size: 17px;
    font-weight: 510;
    color: var(--muted);
    margin-bottom: 10px;
    letter-spacing: -0.2px;
  }
  .own a {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-weight: 550;
  }
  .examples {
    border-top: 1px solid var(--stroke);
  }
  .example {
    padding-block: clamp(18px, 2.4vh, 28px);
    display: grid;
    grid-template-columns: 1fr auto auto;
    gap: clamp(18px, 3.8vw, 72px);
    align-items: center;
    border-bottom: 1px solid var(--rule);
    transition: color 0.12s;
  }
  h3 {
    font-size: clamp(21px, 1.77vw, 27px);
    font-weight: 575;
    line-height: 1.25;
    letter-spacing: -0.85px;
    text-wrap: pretty;
  }
  code {
    color: var(--muted);
    display: flex;
    align-items: center;
    gap: 11px;
    font-size: clamp(15px, 1.19vw, 18px);
    letter-spacing: -0.4px;
  }
  .go {
    color: var(--soft);
    padding-right: 7px;
    transition: transform 0.15s;
  }
  .example:hover,
  .example:hover .go,
  .example:focus-visible {
    color: var(--accent);
  }
  .example:hover .go {
    transform: translateX(4px);
  }
  .own {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 11px;
    margin-top: 23px;
    align-items: center;
    font-size: 16px;
    line-height: 1.4;
    color: var(--muted);
  }
  .own a {
    color: var(--accent);
    min-height: 37px;
  }
  .own a:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  footer {
    grid-area: footer;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 26px;
    color: var(--soft);
    border-top: 1px solid var(--hair);
    padding-top: 17px;
    font-size: 14px;
  }
  footer a {
    display: inline-flex;
    align-items: center;
    min-height: 36px;
  }
  footer a:hover {
    color: var(--accent);
  }
  @media (max-width: 1110px) {
    main {
      grid-template-columns: minmax(0, 0.79fr) minmax(0, 1.21fr);
      column-gap: 35px;
    }
    .run {
      gap: 13px;
    }
    .run .big-action {
      font-size: 15px;
      gap: 12px;
      padding: 3px 14px;
    }
    .local {
      font-size: 12.5px;
    }
  }
  @media (max-width: 900px) {
    main {
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas: 'intro' 'detail' 'list' 'footer';
      width: min(100%, 682px);
      padding-top: 36px;
      row-gap: 32px;
    }
    h1 {
      font-size: clamp(43px, 8.5vw, 62px);
    }
    .intro > p:not(.alert) {
      font-size: 19px;
      margin-top: 11px;
      max-width: 53ch;
    }
    .sql {
      display: none;
    }
    .local button {
      display: inline-flex;
      align-items: center;
      color: var(--ink);
      font-weight: 550;
      gap: 6px;
      min-height: 44px;
      padding-inline: 8px;
    }
    .local span {
      display: none;
    }
    .local button:hover {
      color: var(--accent);
    }
    .run {
      flex-wrap: wrap;
    }

    .run {
      margin-top: 19px;
      min-height: 44px;
    }
    .run .big-action {
      min-height: 44px;
    }
    .local {
      font-size: 14px;
    }
    .example {
      grid-template-columns: 1fr auto;
      grid-template-areas: 'q arrow' 'code arrow';
      gap: 9px 16px;
      padding: 19px 0;
    }
    h3 {
      grid-area: q;
      max-width: 40ch;
    }
    code {
      grid-area: code;
    }
    .go {
      grid-area: arrow;
    }

    .own {
      margin-top: 15px;
    }
  }
  @media (max-width: 520px) {
    main {
      padding-block: 27px 19px;
      row-gap: 25px;
    }
    h1 {
      font-size: clamp(40px, 11.8vw, 56px);
    }
    .intro > p:not(.alert) {
      font-size: 17px;
      margin-top: 9px;
      line-height: 1.4;
      letter-spacing: -0.2px;
    }
    .run {
      gap: 13px;
      margin-top: 16px;
    }
    .local {
      font-size: 13px;
    }
    h2 {
      font-size: 15px;
      margin-bottom: 9px;
    }
    .example {
      padding-block: 16px;
      gap: 8px 8px;
    }
    h3 {
      font-size: 20px;
      letter-spacing: -0.6px;
      max-width: 27ch;
    }
    code {
      font-size: 14px;
      gap: 8px;
    }
    .go {
      padding: 0;
    }
    .own {
      font-size: 15px;
      gap: 0 6px;
    }

    footer {
      font-size: 13px;
      gap: 0 20px;
    }
  }
  @media (max-width: 370px) {
    .run {
      gap: 9px;
    }
    .run .big-action {
      font-size: 14px;
      padding-inline: 12px;
      gap: 8px;
    }
    .local {
      font-size: 11.5px;
    }
  }
</style>
