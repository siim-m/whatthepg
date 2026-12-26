<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';

  const stops = [
    {
      label: 'Postgres in C',
      detail: 'The source',
      copy: 'PostgreSQL’s developers write C. The build starts with the PostgreSQL 19.0 release and keeps its source locations.',
    },
    {
      label: 'LLVM',
      detail: 'Add recording calls',
      copy: 'Clang turns C into simpler instructions. A build step adds calls that remember which parts run and what numbers they compare.',
    },
    {
      label: 'WebAssembly',
      detail: 'Run in a tab',
      copy: 'Emscripten compiles the result into a file the browser can run. Both the database code and the recording calls are in that file.',
    },
  ];

  let selected = $state(1);
</script>

<figure>
  <div
    class="chain"
    role="group"
    aria-label="Build steps"
  >
    {#each stops as step, i (step.label)}
      {#if i > 0}
        <span class="arrow">
          <Icon
            name="arrow"
            size={18}
          />
        </span>
      {/if}
      <button
        onclick={() => (selected = i)}
        aria-pressed={i === selected}
      >
        <svg
          viewBox="0 0 70 50"
          width="70"
          height="50"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          {#if i === 0}
            <path d="M16 3H44L54 13V47H16ZM44 3V13H54M26 16H35M26 23H44M31 30H45M26 37H38" />
          {:else if i === 1}
            <rect
              x="22"
              y="2"
              width="26"
              height="10"
              rx="2"
            />
            <path d="M35 12V19H15V28M35 19H55V28M15 38V43H55V38" />
            <rect
              x="2"
              y="28"
              width="26"
              height="10"
              rx="2"
            />
            <rect
              x="42"
              y="28"
              width="26"
              height="10"
              rx="2"
            />
            <circle
              cx="35"
              cy="19"
              r="3"
              fill="var(--gold)"
              stroke="var(--gold)"
            />
          {:else}
            <rect
              x="4"
              y="4"
              width="62"
              height="42"
              rx="4"
            />
            <path
              d="M4 15H66M11 10H12M17 10H18M23 10H24M25 25L19 30L25 35M45 25L51 30L45 35M38 22L32 38"
            />
          {/if}
        </svg>
        <strong>{step.label}</strong><span>{step.detail}</span>
      </button>
    {/each}
  </div>
  <figcaption aria-live="polite">{stops[selected]?.copy}</figcaption>
</figure>

<style>
  figure {
    margin-block: 25px;
    border: 1px solid var(--stroke);
    border-radius: 11px;
    background: var(--shade);
    padding: 20px;
  }
  .chain {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .arrow {
    color: var(--soft);
  }
  .chain button {
    color: var(--muted);
    border: 1px solid transparent;
    flex: 1;
    display: grid;
    justify-items: center;
    gap: 5px;
    border-radius: 8px;
    padding: 14px 5px;
  }
  .chain button:hover {
    background: var(--raised);
  }
  .chain button[aria-pressed='true'] {
    background: #7ae4be0d;
    border-color: #7ae4be55;
    color: var(--accent);
  }
  .chain svg {
    margin-bottom: 5px;
  }
  .chain strong {
    font-size: 16px;
    font-weight: 600;
  }
  .chain button span {
    color: var(--muted);
    font-size: 14px;
  }
  figcaption {
    min-height: 84px;
    font-size: 16px;
    color: var(--body-text);
    line-height: 1.55;
    border-top: 1px solid var(--rule);
    padding: 16px 3px 0;
    margin-top: 18px;
  }
  @media (max-width: 620px) {
    figure {
      padding: 13px;
    }
    .chain {
      display: grid;
      grid-template-columns: 1fr;
      gap: 6px;
    }
    .chain button {
      grid-template-columns: 52px 1fr;
      grid-template-areas: 'drawing title' 'drawing detail';
      text-align: left;
      justify-items: start;
      gap: 1px 9px;
      min-height: 60px;
      padding: 6px 9px;
    }
    .chain strong {
      grid-area: title;
    }
    .chain button span {
      grid-area: detail;
    }
    .chain svg {
      grid-area: drawing;
      width: 44px;
      height: 40px;
      margin: 0;
      align-self: center;
    }
    .arrow {
      display: none;
    }
    figcaption {
      font-size: 15px;
      min-height: 120px;
    }
  }
</style>
