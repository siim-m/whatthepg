<script lang="ts">
  const paths = {
    left: 'm14.5 6-6 6 6 6',
    right: 'm9.5 6 6 6-6 6',
    arrow: 'M4 12h16m-7-7 7 7-7 7',
    next: 'M5 6v12l9-6-9-6Zm13 0v12',
    back: 'M19 6v12l-9-6 9-6ZM6 6v12',
    play: 'M6 4.5v15L19 12 6 4.5Z',
    pause: 'M6.5 5h3v14h-3zM14.5 5h3v14h-3z',
    run: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
    close: 'M6 6l12 12M6 18 18 6',
    down: 'm6 9 6 6 6-6',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6',
    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v5m0-9v.5',
    expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
    enter: 'M20 5v10H4m5-5-5 5 5 5',
    db: 'M20 5.5C20 7.4 16.4 9 12 9s-8-1.6-8-3.5S7.6 2 12 2s8 1.6 8 3.5Zm0 0v13c0 1.9-3.6 3.5-8 3.5s-8-1.6-8-3.5v-13M4 12c0 1.9 3.6 3.5 8 3.5s8-1.6 8-3.5',
    code: 'M7 6l-5 6 5 6M17 6l5 6-5 6M14 4l-4 16',
    stop: 'M5 5h14v14H5Z',
    layers: 'm2 8 10-5 10 5-10 5L2 8ZM2 12l10 5 10-5M2 16l10 5 10-5',
  };

  const { name, size = 18 }: { readonly name: keyof typeof paths; readonly size?: number } =
    $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill={['play', 'pause', 'stop'].includes(name) ? 'currentColor' : 'none'}
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={paths[name]} />
</svg>
