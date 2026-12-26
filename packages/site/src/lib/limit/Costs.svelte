<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import { sides } from '#lib/debugger/Desk.svelte.ts';
  import type { Experiment } from './Experiment.svelte.ts';
  import type { Evidence } from './Model.ts';

  const { demo, proof }: { readonly demo: Experiment; readonly proof: Evidence } = $props();
</script>

<div class="plate-head">
  <strong>Estimated work</strong>
  <span class="spacer"></span>
  <button onclick={() => (demo.panel = 'costs')}>
    <Icon
      name="info"
      size={15}
    />How costs work
  </button>
</div>
<div class="scores">
  <table>
    <thead>
      <tr>
        <th scope="col">Cost scores</th>
        <th scope="col">ID index</th>
        <th scope="col">Date + sort</th>
      </tr>
    </thead>
    <tbody>
      {#each sides as side (side)}
        {const cost = $derived(proof.costs[side])}
        <tr>
          <th scope="row">LIMIT {33 + side}</th>
          <td class={side === 0 ? 'first' : ''}>
            {#if side === 0}{@render winner()}{/if}{cost.id.toFixed(2)}
          </td>
          <td class={side === 1 ? 'second' : ''}>
            {#if side === 1}{@render winner()}{/if}{cost.date.toFixed(2)}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
<div class="plate-foot">
  <span>Lower scores mean less work. The check marks show which plan Postgres chose.</span>
</div>

{#snippet winner()}
  <svg
    width="17"
    height="17"
    viewBox="0 0 18 18"
    fill="none"
    stroke="currentColor"
    stroke-width="2.1"
    stroke-linecap="round"
    stroke-linejoin="round"
    role="img"
    aria-label="Chosen"
  >
    <path d="M3 9.5 7.25 14 15 4" />
  </svg>
{/snippet}

<style>
  .scores {
    padding: 18px clamp(21px, 2.4vw, 36px) 25px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th,
  td {
    text-align: right;
    padding: 19px 0;
    white-space: nowrap;
    vertical-align: middle;
    line-height: 1.3;
    border-bottom: 1px solid var(--rule);
  }
  th:first-child {
    text-align: left;
  }
  thead th {
    font-size: clamp(14px, 1.16vw, 17px);
    font-weight: 500;
    padding: 10px 0 14px;
    color: var(--muted);
  }
  tbody th,
  td {
    font: 520 clamp(17px, 1.45vw, 23px)/1.3 var(--mono);
    letter-spacing: -0.65px;
  }
  tbody th {
    font-size: clamp(15px, 1.24vw, 19px);
  }
  tbody tr:last-child > * {
    border: none;
    padding-bottom: 7px;
  }
  td {
    color: var(--muted);
  }
  td.first,
  td.second {
    font-weight: 660;
  }
  svg {
    display: inline;
    vertical-align: -1px;
    margin-right: 8px;
  }
  @media (max-width: 600px) {
    .scores {
      padding: 7px 16px 14px;
    }
    th,
    td {
      padding-block: 16px;
    }
    thead th {
      font-size: 13px;
      padding-block: 9px;
    }
    tbody th {
      font-size: 14px;
    }
    td {
      font-size: 16px;
    }
    svg {
      width: 14px;
      height: 14px;
      margin-right: 4px;
    }
  }
  @media (max-width: 360px) {
    .scores {
      padding-inline: 12px;
    }
    td {
      font-size: 14px;
    }
    tbody th,
    thead th {
      font-size: 12px;
    }
  }
</style>
