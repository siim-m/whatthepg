<script lang="ts">
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import Icon from '#lib/controls/Icon.svelte';
  import { getLab } from '#lib/data/Lab.svelte.ts';
  import Essay from './Essay.svelte';
  import { loadExample, type Example } from './Example.svelte.ts';
  import Inspector from './Inspector.svelte';
  import Tour from './Tour.svelte';

  const variants = [
    { key: 'tour', title: 'A · Guided tour' },
    { key: 'debug', title: 'B · Debugger' },
    { key: 'essay', title: 'C · Essay' },
  ];

  const comparing = import.meta.env.DEV || import.meta.env['VITE_COMPARE'] === '1';
  const lab = getLab();
  let example = $state.raw<Example>();
  let error = $state(false);
  let index = $state(0);
  let menu = $state(false);
  let viewport = $state.raw<HTMLElement>();
  const current = $derived(variants[index]);

  const load = async () => {
    error = false;

    try {
      example = await loadExample(lab);
    } catch {
      error = true;
    }
  };

  onMount(() => {
    const requested = page.url.searchParams.get('variant');
    index = Math.max(
      0,
      variants.findIndex((v) => v.key === requested)
    );
    void load();
  });

  function select(next: number) {
    menu = false;
    index = (next + variants.length) % variants.length;
    const url = new URL(page.url.href);
    url.searchParams.set('variant', variants[index]?.key ?? 'tour');
    void replaceState(url, page.state);
    viewport?.scrollTo({ top: 0, behavior: 'instant' });
  }

  const stepThrough = (at: number) => {
    if (!example) return;
    example.workspace.openStep(example.run, at);
    select(1);
  };

  const keys = (event: KeyboardEvent) => {
    if (
      !comparing ||
      event.defaultPrevented ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey ||
      document.querySelector('dialog[open]') ||
      (event.target instanceof HTMLElement &&
        event.target.closest('input,textarea,select,[contenteditable]'))
    )
      return;

    if (event.key === 'Escape') menu = false;

    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    select(index + (event.key === 'ArrowLeft' ? -1 : 1));
  };
</script>

<svelte:window onkeydown={keys} />
<div class={['showroom', current?.key, comparing && 'comparing']}>
  <div
    class="viewport"
    bind:this={viewport}
  >
    {#if example}
      {#if index === 1}
        <Inspector {example} />
      {:else if index === 2}
        <Essay
          {example}
          inspect={() => select(1)}
          {stepThrough}
        />
      {:else}
        <Tour
          {example}
          inspect={() => select(1)}
          {stepThrough}
        />
      {/if}
    {:else}
      <div
        class={['loading', index !== 0 && 'paper']}
        role="status"
      >
        {#if error}
          <p>We couldn’t load the recording. <button onclick={load}>Try again</button></p>
        {:else}
          <p>Opening the recorded query…</p>
        {/if}
      </div>
    {/if}
  </div>
  {#if comparing}
    <nav aria-label="Compare prototypes">
      {#if menu}
        <div class="choices">
          {#each variants as item, i (item.key)}
            <button
              aria-current={index === i ? 'page' : undefined}
              onclick={() => select(i)}
            >
              {item.title}
            </button>
          {/each}
        </div>
      {/if}
      <button
        aria-label="Previous design"
        onclick={() => select(index - 1)}
      >
        <Icon
          name="left"
          size={16}
        />
      </button>
      <button
        class="label"
        aria-expanded={menu}
        onclick={() => (menu = !menu)}
      >
        {current?.title}
      </button>
      <button
        aria-label="Next design"
        onclick={() => select(index + 1)}
      >
        <Icon
          name="right"
          size={16}
        />
      </button>
    </nav>
  {/if}
</div>

<style>
  .showroom {
    --safe: env(safe-area-inset-bottom);
    height: 100dvh;
    background: #0e1114;
    position: relative;
  }
  .comparing {
    padding-bottom: calc(56px + var(--safe));
  }
  .showroom.debug {
    background: #f5f5f8;
  }
  .showroom.essay {
    background: #f8f5eb;
  }
  .viewport {
    height: 100%;
    overflow: auto;
    overscroll-behavior: contain;
  }
  @media (pointer: coarse) {
    .comparing {
      padding-bottom: calc(62px + var(--safe));
    }
  }

  .loading {
    display: grid;
    place-items: center;
    min-height: 100svh;
    background: #0d1012;
    color: #e3e7e6;
  }
  .paper {
    background: #f9f8f2;
    color: #202225;
  }
  .loading button {
    text-decoration: underline;
  }
  nav,
  .choices {
    background: #242529;
    color: #fff;
    border: 1px solid #ffffff36;
    box-shadow:
      0 3px 20px #0002,
      0 1px 5px #0001;
  }
  nav {
    font:
      500 12px/1 system-ui,
      sans-serif;
    position: fixed;
    bottom: calc(10px + env(safe-area-inset-bottom));
    left: 50%;
    transform: translateX(-50%);
    z-index: 60;
    display: flex;
    align-items: center;
    border-radius: 40px;
    padding: 2px;
  }
  nav button {
    min-width: 36px;
    height: 32px;
    display: grid;
    place-items: center;
    border-radius: 30px;
  }
  nav button:hover,
  .choices button[aria-current] {
    background: #ffffff1a;
  }
  nav button:focus-visible {
    outline: 2px solid #aeb8ff;
    outline-offset: -2px;
  }
  .label {
    width: 110px;
  }
  .choices {
    position: absolute;
    bottom: calc(100% + 6px);
    left: 0;
    right: 0;
    border-radius: 16px;
    padding: 5px;
  }
  .choices button {
    width: 100%;
    border-radius: 11px;
  }
  @media (pointer: coarse) {
    nav button {
      height: 39px;
      min-width: 42px;
    }
  }
</style>
