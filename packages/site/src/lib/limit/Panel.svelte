<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import About from '#lib/debugger/About.svelte';
  import Tables from '#lib/debugger/Tables.svelte';
  import type { Verification } from '#lib/debugger/Verification.ts';
  import type { Experiment, Panel as Topic } from './Experiment.svelte.ts';
  import Reason from './Reason.svelte';

  const {
    demo,
    topic,
    verification,
  }: { readonly demo: Experiment; readonly topic: Topic; readonly verification: Verification } =
    $props();

  const exampleQueries = $derived(
    demo.step === 'question'
      ? demo.scenario.sql
      : ((demo.step === 'challenge' && demo.fixed ? demo.fixed : demo.pair)?.map(
          (item) => item.sql
        ) ?? demo.scenario.sql)
  );

  const resetting = $derived(topic === 'empty' || topic === 'reset');

  const names = {
    intro: 'How it works',
    time: 'Measuring query time',
    graph: 'Reading a recording',
    sample: 'The sample shop',
    tables: 'Your database',
    query: 'The two queries',
    reason: 'Why this plan?',
    costs: 'Postgres cost estimates',
    empty: 'Start with an empty database?',
    reset: 'Restore the sample shop?',
  };

  const show = (dialog: HTMLDialogElement) => {
    dialog.showModal();

    return () => dialog.close();
  };

  const close = () => (demo.panel = undefined);
</script>

<dialog
  class={['sheet', resetting && 'narrow']}
  aria-labelledby="heading"
  {@attach show}
  onclose={close}
  onclick={(e) => {
    if (e.target === e.currentTarget) close();
  }}
>
  <div>
    <div class="panel-top">
      <h2 id="heading">{names[topic]}</h2>
      <button
        class="square"
        aria-label="Close"
        onclick={close}
      >
        <Icon name="close" />
      </button>
    </div>
    {#if topic === 'tables' || topic === 'sample'}
      <Tables
        guide
        desk={topic === 'tables' ? demo.workspace : demo.catalog}
        playground={() => {
          close();
          demo.write();
        }}
      />
    {:else if topic === 'empty' || topic === 'reset'}
      <div class="body">
        <p>
          This clears your tables, SQL draft and run history in this tab. The guided example keeps
          its own data.
        </p>
        <div class="confirm">
          <button
            class="quiet"
            onclick={close}
          >
            Cancel
          </button>
          <button
            class="primary"
            onclick={() => demo.reset(topic === 'empty')}
          >
            {topic === 'empty' ? 'Start empty' : 'Restore shop'}
          </button>
        </div>
      </div>
    {:else if topic === 'reason'}
      {#if demo.limits.selected}
        <Reason
          {demo}
          record={demo.limits.selected}
        />
      {/if}
    {:else if topic === 'query'}
      <div class="body">
        <p>Each query starts with the same sample data.</p>
        {#each exampleQueries as sql (sql)}
          <pre>{sql}</pre>
          <button
            class="text-link"
            onclick={() => demo.write(sql)}
          >
            Edit this query
            <Icon
              name="arrow"
              size={15}
            />
          </button>
        {/each}
      </div>
    {:else if topic === 'time'}
      <div class="body">
        {#if demo.name === 'sql'}
          <p>
            In the editor, Postgres runs each statement once. We show the time for the last one,
            including the work of saving its steps for replay.
          </p>
          <p>
            The editor keeps your changes. Creating an index in one run can change the next query’s
            time.
          </p>
        {:else}
          <p>
            Saving each step takes time. To measure a query, we run it separately with that feature
            switched off.
          </p>
          {#if demo.saved}
            <p>
              The saved times come from the computer that built this site. We timed each query nine
              times and show the middle result. Use <strong>Measure here</strong> to get your own
              times.
            </p>
          {:else}
            <p>
              We run each query twice to warm up Postgres, then time it three times on this device.
              We show the middle time so one unusually slow run won’t dominate.
            </p>
          {/if}
          <p>
            We run it once more to capture the steps and row counts. Downloads and replay are
            outside the measured time.
          </p>
        {/if}
        <a
          class="read"
          href="how-it-works#timing"
        >
          How measurements work
          <Icon
            name="arrow"
            size={15}
          />
        </a>
      </div>
    {:else if topic === 'costs'}
      <div class="body">
        <p>
          Postgres adds up the work it expects to do. Reading data and comparing two numbers each
          add to the cost. The score lets Postgres compare different ways to answer the same query.
        </p>
        <p>
          The ID plan can start sending rows as soon as it finds a match. The date plan has to
          collect and sort the matches first.
        </p>
        <p>Cost is a score for comparing plans. You can’t convert it to milliseconds.</p>
        {#if demo.proof}
          <h3>Why does 1% matter?</h3>
          <p>
            When two plans cost nearly the same, Postgres can favor the one that starts sooner. Here
            it checks whether the ID plan costs over 1% more than the date plan.
          </p>
          {#each demo.proof.costs as cost, side (side)}
            <div class="detail">
              <strong>LIMIT {33 + side}</strong>
              <p>
                ID cost {cost.margin.left} {cost.margin.passed ? 'is above' : 'is below'}
                {cost.margin.right}, the date cost plus 1%.
              </p>
              <p>
                {#if side === 0}
                  Postgres checks the reverse too. The date plan is over 1% more expensive and
                  slower to start, so it drops out.
                {:else}
                  The ID plan starts sooner, but the date plan costs less in total. Both stay in the
                  running. For this query Postgres picks the lower total.
                {/if}
              </p>
              <button
                class="text-link"
                onclick={() => {
                  close();
                  demo.inspectStep(side === 0 ? 0 : 1, cost.margin.event);
                }}
              >
                Inspect line {cost.margin.line}<Icon
                  name="arrow"
                  size={15}
                />
              </button>
            </div>
          {/each}
        {/if}
        <a
          class="read"
          href="how-it-works#planner"
        >
          How Postgres builds a plan
          <Icon
            name="arrow"
            size={15}
          />
        </a>
      </div>
    {:else}
      <About
        guided
        {verification}
        {topic}
      />
    {/if}
  </div>
</dialog>

<style>
  .sheet {
    background: var(--surface);
    color: var(--ink);
    border-radius: 13px;
    border: 1px solid var(--rule);
    width: min(650px, 100% - 24px);
    max-height: min(85dvh, 900px);
    max-width: 100%;
    margin: auto;
    padding: 0;
    overscroll-behavior: contain;
  }
  .sheet::backdrop {
    background: #040608bc;
  }
  .sheet.narrow {
    width: min(430px, 100% - 24px);
  }
  .panel-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    position: sticky;
    top: 0;
    z-index: 2;
    background: var(--surface);
    border-bottom: 1px solid var(--rule);
    padding: 14px 18px 14px 24px;
  }
  .panel-top h2 {
    font-size: 20px;
    font-weight: 640;
    letter-spacing: -0.55px;
    line-height: 1.25;
  }
  .body .read {
    color: var(--accent);
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 40px;
    margin-top: 12px;
  }
  .body .read:hover {
    text-decoration: underline;
  }
  .body .text-link {
    margin-top: 5px;
  }
  .body {
    padding: 22px 24px 26px;
    color: var(--muted);
    font-size: 16px;
    line-height: 1.5;
  }
  .confirm {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 12px;
    margin-top: 24px;
  }
  .body h3 {
    font-size: 18px;
    font-weight: 630;
    color: var(--ink);
    margin-top: 21px;
  }
  .body h3 + p {
    margin-top: 9px;
  }
  .detail {
    padding-top: 17px;
    border-top: 1px solid var(--rule);
    margin-top: 17px;
  }
  .detail strong {
    font-family: var(--mono);
    color: var(--ink);
    font-weight: 550;
  }
  .body .detail p {
    margin-top: 6px;
  }
  .detail .text-link {
    color: var(--accent);
    margin-top: 4px;
  }
  .body :is(p, pre) + * {
    margin-top: 15px;
  }
  .body pre {
    font: 500 14px/1.6 var(--mono);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    padding: 14px;
    color: var(--ink);
    background: var(--base);
    border-radius: 7px;
  }
</style>
