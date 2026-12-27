<script lang="ts">
  import { brand } from './Site.ts';

  const {
    current = 'home',
  }: {
    readonly current?: 'home' | 'story' | 'trace' | 'how-it-works';
  } = $props();
</script>

<header class="topbar">
  <div class="inner">
    <a
      class="brand"
      href="./"
      aria-label={brand + ' home'}
    >
      <img
        src="logo.svg"
        width="36"
        height="36"
        alt=""
      />
      <span>{brand}</span>
    </a>
    <span class="spacer"></span>
    <nav aria-label="Primary">
      <a
        class={['nav-link', (current === 'home' || current === 'story') && 'active']}
        href="./"
        aria-current={current === 'home' ? 'page' : undefined}
      >
        Stories
      </a>
      <a
        class={['nav-link', current === 'how-it-works' && 'active']}
        href="how-it-works"
        aria-current={current === 'how-it-works' ? 'page' : undefined}
      >
        How it works
      </a>
      <a
        class={['nav-link', current === 'trace' && 'active']}
        href="trace"
        aria-current={current === 'trace' ? 'page' : undefined}
      >
        SQL Tracer
      </a>
    </nav>
  </div>
</header>

<style>
  .topbar {
    border-bottom: 1px solid var(--hair);
    background: var(--bg);
    flex: none;
  }
  .inner {
    display: flex;
    align-items: center;
    gap: 12px;
    width: min(100%, 1440px);
    padding: 0 var(--outer, clamp(18px, 4vw, 64px));
    height: 64px;
    margin: auto;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    font-size: 19px;
    font-weight: 710;
    letter-spacing: -0.65px;
    color: var(--ink);
    text-decoration: none;
    min-height: 44px;
  }
  .brand img {
    width: 36px;
    height: 36px;
    flex: none;
  }
  nav {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .nav-link {
    display: inline-flex;
    align-items: center;
    min-height: 38px;
    padding: 0 12px;
    border-radius: 6px;
    font-size: 14.5px;
    font-weight: 530;
    color: var(--muted);
    text-decoration: none;
  }
  .nav-link:hover {
    color: var(--ink);
    background: var(--raised);
  }
  .nav-link.active {
    color: var(--ink);
  }
  @media (max-width: 720px) {
    .inner {
      height: 58px;
      gap: 6px;
    }
    .brand {
      font-size: 17px;
      gap: 7px;
    }
    .brand img {
      width: 30px;
      height: 30px;
    }
    .nav-link {
      padding: 0 8px;
      font-size: 13.5px;
    }
  }
  @media (max-width: 440px) {
    .nav-link:first-child {
      display: none;
    }
    .brand {
      font-size: 16px;
    }
  }
</style>
