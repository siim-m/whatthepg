<script lang="ts">
  import { untrack } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import { count } from '#lib/figures/Format.ts';
  import CodeReceipt from '#lib/guide/CodeReceipt.svelte';
  import Metadata from '#lib/guide/Metadata.svelte';
  import { getSession } from '#lib/guide/Session.svelte.ts';
  import StoryShell from '#lib/guide/StoryShell.svelte';

  const { data } = $props();
  const session = getSession();

  const { baseA, baseB } = untrack(() => {
    const a = data.story.facts.measured.find((m) => m.signUps === 0 && !m.hasCondition);
    const b = data.story.facts.measured.find((m) => m.signUps === 0 && m.hasCondition);

    if (!a || !b) throw new Error('Missing Already true summary data');

    return { baseA: a, baseB: b };
  });

  const fmtMs = (ms: number) =>
    ms < 10
      ? ms.toFixed(1) + ' ms'
      : ms < 1000
        ? Math.round(ms) + ' ms'
        : (ms / 1000).toFixed(2) + ' s';

  const maxRead = Math.max(1, baseA.usersRead, baseB.usersRead);
  const traceHref = 'trace?preset=already&side=1&at=initial_cost_nestloop:3432';

  const handoff = () => {
    session.prepareTrace({
      preset: 'already',
      side: 1,
      at: 'initial_cost_nestloop:3432',
      fromStory: { slug: 'already', title: 'Already true' },
    });
  };
</script>

<Metadata
  address={data.address}
  path="already"
  title="Why adding a true WHERE condition can make Postgres 50× slower · What the PG?"
  description="Adding AND country = 'Iceland' when you already filtered city = 'Reykjavik' returns the exact same 79 rows, but turns 2 table scans into 120."
/>

<StoryShell
  slug="already"
  title="Why does adding a true condition make a query 50× slower?"
  lead="Find people in Reykjavik who share a name. Add AND a.country = 'Iceland'. Every user in Reykjavik is in Iceland, so the answer is identical, yet the query gets 50× slower."
>
  <section
    class="panel-box"
    aria-label="City only vs city and country comparison"
  >
    <div class="sql-block">
      <code><b>SELECT</b> a.email, b.email</code>
      <code><b>FROM</b> users a <b>JOIN</b> users b</code>
      <code><b>ON</b> a.name = b.name <b>AND</b> a.city = b.city <b>AND</b> a.id &lt; b.id</code>
      <code class="diff-a">− <b>WHERE</b> a.city = <i>'Reykjavik'</i>;</code>
      <code class="diff-b">
        + <b>WHERE</b> a.city = <i>'Reykjavik'</i> <b>AND</b> a.country = <i>'Iceland'</i>;
      </code>
    </div>

    <div class="compare">
      <div class="side">
        <div class="side-head">
          <span class="letter">A</span>
          <strong>City only</strong>
          <span class="plan">{baseA.plan}</span>
          <strong class="time tag-good">{fmtMs(baseA.milliseconds)}</strong>
        </div>
        <div
          class="track"
          aria-hidden="true"
        >
          <div
            class="fill good"
            style:width={Math.max(2, (100 * baseA.usersRead) / maxRead) + '%'}
          ></div>
        </div>
        <div class="facts">
          <span>Expected <strong>{count(baseA.expected)}</strong> Reykjavik users</span>
          <span><strong>{count(baseA.scans)}</strong> scans</span>
          <span><strong>{count(baseA.usersRead)}</strong> rows read</span>
        </div>
      </div>

      <div class="side">
        <div class="side-head">
          <span class="letter b">B</span>
          <strong>City + country</strong>
          <span class="plan">{baseB.plan}</span>
          <strong class="time tag-warn">{fmtMs(baseB.milliseconds)}</strong>
        </div>
        <div
          class="track"
          aria-hidden="true"
        >
          <div
            class="fill warn"
            style:width={Math.max(2, (100 * baseB.usersRead) / maxRead) + '%'}
          ></div>
        </div>
        <div class="facts">
          <span>
            Expected <strong class="tag-warn">{count(baseB.expected)}</strong> user (actually 119)
          </span>
          <span><strong class="tag-warn">{count(baseB.scans)}</strong> scans</span>
          <span><strong class="tag-warn">{count(baseB.usersRead)}</strong> rows read</span>
        </div>
      </div>
    </div>

    <div class="panel-foot controls">
      <a
        class="cta-secondary"
        href={traceHref}
        onclick={handoff}
      >
        Edit &amp; run in SQL Tracer
        <Icon
          name="arrow"
          size={15}
        />
      </a>
    </div>
  </section>

  <section class="prose">
    <h2>Why the planner underestimates to 1 row</h2>
    <p>
      Postgres stores statistics for each column separately. It knows that <strong>1.19%</strong> of
      users live in Reykjavik and <strong>1.19%</strong> live in Iceland, but it doesn’t know those
      are the exact same people. To estimate how many match both, it multiplies:
      <code>0.0119 × 0.0119 = 0.00014161</code>. Out of 10,000 users, that is <strong>1.4</strong>,
      which rounds down to <strong>1 row</strong>.
    </p>
    <p>
      When Postgres expects 1 outer row, a <strong>Nested Loop</strong> looks cheapest because the
      cost formula skips rescan costs whenever <code>outer_path_rows &lt;= 1</code>. When 119 rows
      match, Postgres runs the inner scan <strong>119 times</strong>.
    </p>
    <p>
      The real fix is telling Postgres that the two columns belong together with
      <code>CREATE STATISTICS users_place ON city, country FROM users</code> followed by
      <code>ANALYZE users</code>.
    </p>
  </section>

  <CodeReceipt
    excerpt={data.story.loopExcerpt}
    {traceHref}
    onTrace={handoff}
    note="With city only, outer_path_rows is 119, so Postgres adds the cost of 118 rescans and chooses a Merge Join. With city + country, outer_path_rows collapses to 1, skipping the rescan penalty."
  />
</StoryShell>

<style>
  .sql-block {
    padding: 16px 22px;
    background: var(--base);
    border-bottom: 1px solid var(--hair);
    font: 500 14px/1.75 var(--mono);
    overflow-x: auto;
  }
  .sql-block code {
    display: block;
    white-space: pre;
    color: var(--ink);
  }
  .sql-block b {
    color: var(--keyword);
    font-weight: 550;
  }
  .sql-block i {
    color: var(--gold);
    font-style: normal;
  }
  .diff-a {
    color: var(--a) !important;
    background: #83d9ff10;
    margin: 4px -22px 0;
    padding: 0 22px;
  }
  .diff-b {
    color: var(--b) !important;
    background: #c5abff10;
    margin: 0 -22px;
    padding: 0 22px;
  }
  .compare {
    padding: 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .side-head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 10px;
  }
  .side-head strong {
    font-size: 15px;
    font-weight: 620;
    color: var(--ink);
  }
  .side-head .plan {
    font-size: 13.5px;
    color: var(--soft);
  }
  .side-head .time {
    margin-left: auto;
    font: 650 16px var(--mono);
  }
  .track {
    height: 12px;
    background: var(--raised);
    border-radius: 3px;
    margin-top: 9px;
    overflow: hidden;
  }
  .fill {
    height: 100%;
    border-radius: 3px;
  }
  .fill.good {
    background: var(--accent);
  }
  .fill.warn {
    background: var(--warn);
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
    margin-top: 8px;
    font-size: 13.5px;
    color: var(--muted);
  }
  .facts strong {
    color: var(--ink);
    font-family: var(--mono);
    font-weight: 600;
  }
  .controls {
    padding-block: 14px;
  }
  @media (max-width: 640px) {
    .sql-block,
    .compare {
      padding-inline: 15px;
    }
    .diff-a,
    .diff-b {
      margin-inline: -15px;
      padding-inline: 15px;
    }
    .sql-block {
      font-size: 12px;
    }
  }
</style>
