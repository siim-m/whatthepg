<!-- @component Goes between the published design and the ones it could be replaced by; only in builds with VITE_COMPARE set. -->
<script lang="ts">
  import { page } from '$app/state';

  const designs = [
    { route: '/', href: './', name: 'Original article' },
    { route: '/watch', href: 'watch', name: 'Tour' },
    { route: '/debugger', href: 'debugger', name: 'Debugger' },
    { route: '/guess', href: 'guess', name: 'Guess first' },
    { route: '/story', href: 'story', name: 'One story' },
    { route: '/bench', href: 'bench', name: 'Workbench' },
  ];
</script>

<nav
  class="bg-ink text-paper flex justify-center overflow-x-auto"
  aria-label="Designs to compare"
>
  {#each designs as { route, href, name } (route)}
    <a
      class={[
        'flex min-h-11 items-center px-2.5 pt-0.5 text-[0.9375rem] whitespace-nowrap sm:px-5',
        page.route.id === route ? 'bg-paper text-ink font-bold' : 'hover:bg-muted',
      ]}
      {href}
      aria-current={page.route.id === route ? 'page' : undefined}
      data-sveltekit-reload
    >
      {name}
    </a>
  {/each}
</nav>
