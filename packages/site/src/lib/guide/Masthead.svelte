<script lang="ts">
  import Icon from '#lib/controls/Icon.svelte';
  import type { Experiment } from '#lib/limit/Experiment.svelte.ts';
  import StepBack from '#lib/limit/StepBack.svelte';
  import { brand } from './Site.ts';

  const {
    demo,
    front = false,
    reading = false,
    returning = false,
  }: {
    readonly demo?: Experiment | undefined;
    readonly front?: boolean;
    readonly reading?: boolean;
    readonly returning?: boolean;
  } = $props();

  const writing = $derived(demo?.step === 'sql');
  const exploring = $derived(demo?.step === 'try' || writing);
</script>

<header class={['masthead', !!demo?.inspection && 'inspecting']}>
  <div class={['topline', (front || reading) && 'front']}>
    <a
      class="brand"
      href="./"
      aria-label={brand + ' All examples'}
    >
      <img
        src="logo.svg"
        width="40"
        height="40"
        alt=""
      />
      {#if !front}<span>{brand}</span>{/if}
    </a>
    {#if demo && !exploring && !demo.inspection && demo.step !== 'question'}
      <div class="compact"><StepBack {demo} /></div>
    {/if}
    <span class={['version', front && 'home-version']}>Postgres 19.0</span>
    <span class="spacer"></span>
    {#if reading}
      <a
        class="quiet about"
        href="./"
      >
        Examples
      </a>
    {:else}
      <a
        class="quiet about"
        href="how-it-works"
        aria-label="How it works"
      >
        <Icon
          name="info"
          size={17}
        /><span>How it works</span>
      </a>
    {/if}
    {#if demo?.inspection}
      <button
        class="quiet shortcut"
        onclick={demo.back}
      >
        <Icon
          name="left"
          size={17}
        />Back
      </button>
    {:else if writing}
      {#if returning}
        <button
          class="quiet shortcut"
          onclick={() => window.history.back()}
        >
          <Icon
            name="left"
            size={17}
          />Back
        </button>
      {:else}
        <a
          class="quiet shortcut"
          href="./"
        >
          Examples
        </a>
      {/if}
    {:else if demo}
      <button
        class="quiet shortcut"
        disabled={demo.busy}
        onclick={() => demo.write()}
      >
        <Icon
          name="code"
          size={17}
        />Your SQL
      </button>
    {:else}
      <a
        class="quiet shortcut"
        href="sql"
      >
        <Icon
          name="code"
          size={17}
        />Your SQL
      </a>
    {/if}
  </div>
</header>

<style>
  .compact {
    display: none;
  }
  .masthead {
    border-bottom: 1px solid var(--hair);
    flex: none;
  }
  .topline {
    display: flex;
    align-items: center;
    gap: 12px;
    width: min(100%, 1510px);
    padding: 0 var(--outer);
    height: 72px;
    margin: auto;
  }
  .brand,
  .version {
    display: flex;
    align-items: center;
  }
  .brand {
    font-size: 20px;
    letter-spacing: -0.7px;
    font-weight: 710;
    gap: 9px;
    min-height: 44px;
  }
  .brand img {
    flex: none;
    width: 40px;
  }
  .version {
    font-size: 13px;
    font-weight: 490;
    color: var(--soft);
    border-left: 1px solid var(--rule);
    padding: 2px 0 0 16px;
    line-height: 1.15;
    height: 19px;
    margin-left: 4px;
  }
  .masthead .shortcut {
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--rule);
    padding: 0 15px;
    min-height: 36px;
  }
  .shortcut :global(svg) {
    color: var(--accent);
  }
  .masthead .shortcut:hover {
    border-color: var(--soft);
  }
  .topline .about {
    font-size: 15px;
    min-height: 38px;
    padding-inline: 12px;
  }
  .masthead.inspecting .topline {
    height: 55px;
    width: 100%;
    padding-inline: var(--pad);
  }
  @media (max-width: 780px) {
    .version {
      display: none;
    }
    .topline {
      height: 60px;
      gap: 6px;
    }
    .brand {
      font-size: 18px;
      gap: 6px;
    }
    .brand img {
      width: 34px;
    }
    .masthead .shortcut {
      padding-inline: 10px;
      font-size: 13px;
      gap: 6px;
    }
  }
  @media (max-width: 540px) {
    .topline .about span {
      display: none;
    }
    .topline.front .about span {
      display: inline;
    }
    .topline.front .about :global(svg) {
      display: none;
    }
    .topline.front .about {
      font-size: 13px;
      padding-inline: 5px;
      white-space: nowrap;
    }
    .topline.front .brand {
      font-size: 16px;
      gap: 4px;
    }
    .topline.front .brand img {
      width: 32px;
    }
    .topline.front .shortcut {
      padding-inline: 9px;
    }
    .topline.front .shortcut :global(svg) {
      display: none;
    }
    .topline .about {
      padding: 0;
      min-width: 34px;
    }
    .topline {
      gap: 4px;
    }
    .brand {
      font-size: 17px;
    }
  }
  @media (max-width: 375px) {
    .topline {
      padding-inline: 12px;
    }
    .brand {
      font-size: 16px;
      gap: 4px;
    }
    .brand img {
      width: 30px;
    }
    .masthead .shortcut {
      padding-inline: 7px;
      gap: 3px;
    }
    .masthead .shortcut :global(svg) {
      display: none;
    }
  }
  @media (max-width: 362px) {
    .topline.front .brand span {
      font-size: 15px;
    }
    .topline.front .brand img {
      display: none;
    }
    .topline.front .about {
      padding-inline: 2px;
    }
    .topline.front .shortcut {
      padding-inline: 6px;
    }
  }
  @media (max-width: 860px) {
    .masthead.inspecting {
      position: sticky;
      top: 0;
      z-index: 5;
      background: var(--bg);
    }
  }
  @media (max-width: 600px) and (max-height: 740px) {
    .topline:has(.compact) .brand span {
      display: none;
    }
    .compact {
      display: block;
      margin-left: 10px;
    }
    .topline {
      height: 52px;
    }
  }
  .topline a {
    text-decoration: none;
  }
  .topline a:hover {
    color: var(--accent);
  }
  .topline .shortcut:hover {
    color: var(--ink);
  }
  .topline a:focus-visible {
    outline-offset: 3px;
  }

  .masthead {
    background: var(--bg);
  }
  .topline.front .brand:has(+ .home-version) img {
    display: block;
    width: 42px;
  }
  @media (max-width: 540px) {
    .topline.front .brand:has(+ .home-version) img {
      width: 35px;
    }
  }
  .home-version {
    display: flex;
    border: 0;
    margin: 0;
    padding: 2px 0 0;
    color: var(--muted);
    font-size: 15px;
  }
  @media (max-width: 540px) {
    .home-version {
      font-size: 13px;
      margin-left: 4px;
    }
  }
  @media (max-width: 355px) {
    .home-version {
      font-size: 12px;
    }
  }
</style>
