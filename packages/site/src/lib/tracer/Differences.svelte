<script lang="ts">
  import type { Atlas } from '@whatthepg/trace/Atlas';
  import { differences } from './Differences.ts';
  import type { Result } from './Execution.ts';
  import { letter, sides, type Tracer } from './Tracer.svelte.ts';

  const {
    tracer,
    a,
    b,
    atlas,
  }: { readonly tracer: Tracer; readonly a: Result; readonly b: Result; readonly atlas: Atlas } =
    $props();

  const comparison = $derived(differences(tracer.lab, atlas, [a.run, b.run]));
</script>

<div class="differences">
  <svelte:boundary>
    {const report = $derived(await comparison)}
    {#if report.branches.length}
      <p class="intro">
        These tests gave opposite answers. Pick a value to see the line.{#if report.partial}
          Part of the log is missing.
        {/if}
      </p>
      {#each report.branches as branch (branch.name + branch.file + branch.line)}
        <div class={['branch', tracer.workspace.branch === branch && 'chosen']}>
          <div class="location">
            <code title={branch.code}>{branch.name}</code>
            <span>{branch.file + ' · ' + branch.line}</span>
          </div>
          <div class="pair">
            {#each sides as side (side)}
              <button
                disabled={tracer.busy}
                title={'Open ' + letter(side) + ' at line ' + branch.line}
                onclick={() => tracer.jump(side, branch)}
              >
                <span class={['letter', side === 1 && 'b']}>{letter(side)}</span>
                <code>{branch.values[side].text}</code>
              </button>
            {/each}
          </div>
        </div>
      {/each}
    {:else}
      <p class="wait">
        No opposite answers found among the tests we could match. Compare the rows and plans to
        check for other differences.
      </p>
    {/if}
    {#snippet pending()}
      <p class="wait"><span class="spinner"></span> Matching recorded comparisons…</p>
    {/snippet}
    {#snippet failed()}
      <p class="wait">Couldn’t load the source for this comparison. Switch tabs and try again.</p>
    {/snippet}
  </svelte:boundary>
</div>

<style>
  .differences {
    font-size: 13px;
    overflow: auto;
    overscroll-behavior: contain;
    flex: 1;
    min-width: 0;
  }
  .intro {
    padding: 10px 17px;
    color: var(--muted);
    background: var(--panel);
    line-height: 1.35;
  }
  .branch {
    border-top: 1px solid var(--hair);
    padding: 10px 16px;
  }
  .branch.chosen {
    box-shadow: inset 2px 0 var(--gold);
    background: #ffd18306;
  }
  .location,
  .pair,
  button {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .location span {
    color: var(--soft);
    font-size: 12px;
  }
  .location code {
    font-size: 12.5px;
    overflow-wrap: anywhere;
  }
  .pair {
    margin-top: 5px;
  }
  button {
    font-size: 12px;
    text-align: left;
    flex: 1;
    min-height: 29px;
    color: var(--muted);
    border-radius: 4px;
    padding-right: 2px;
  }
  button code {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  button:hover {
    color: var(--ink);
    background: var(--raised);
  }
  .wait {
    padding: 22px;
    display: flex;
    align-items: center;
    gap: 9px;
    color: var(--muted);
    font-size: 14px;
    min-height: 100%;
    justify-content: center;
    line-height: 1.4;
  }
  @media (max-width: 1100px) {
    .pair {
      align-items: flex-start;
      gap: 4px;
    }
    button {
      font-size: 11.5px;
      gap: 5px;
    }
  }
  @media (max-width: 510px) {
    .pair {
      display: block;
    }
    .intro,
    .branch {
      padding: 8px 13px;
    }
    .location {
      flex-wrap: wrap;
      gap: 3px 8px;
    }
    button {
      font-size: 12px;
      min-height: 31px;
      width: 100%;
      gap: 7px;
    }
  }
</style>
