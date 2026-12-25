<!-- @component Every order as one dot, oldest first, with those that a query read filled in as it went. -->
<script
  lang="ts"
  module
>
  export type Scene = 'Shop' | 'Sort' | 'Walk' | 'Belief';
</script>

<script lang="ts">
  import type * as LimitCliff from '#lib/chapters/LimitCliff.ts';

  interface Props {
    readonly facts: LimitCliff.Facts;
    readonly scene: Scene;
    /** How wide it is for each dot of its height. */
    readonly aspect?: number;
  }

  const { facts, scene, aspect = 1.7 }: Props = $props();

  /** SYNC: the captions say how much slower than Postgres this goes. */
  const slowdown = 30;

  const paper = 255;
  const grain = 0.55;

  const fixedNoise = (order: number): number => {
    const mixed = Math.sin(order * 12.9898) * 43_758.5453;

    return mixed - Math.floor(mixed);
  };

  const columns = $derived(Math.round(Math.sqrt(facts.orders * aspect)));
  const rows = $derived(Math.ceil(facts.orders / columns));
  const spacing = $derived(facts.orders / facts.matches);

  const isWanted = (order: number): boolean =>
    scene === 'Belief'
      ? Math.floor(order / spacing) > Math.floor((order - 1) / spacing)
      : order >= facts.firstMatch;

  const trip = $derived.by(() => {
    const [slow, fast] = [facts.points[facts.lastSlow - 1], facts.points[facts.lastSlow]];

    switch (scene) {
      case 'Sort':
        return {
          from: facts.firstMatch,
          to: facts.orders,
          takes: (fast?.milliseconds ?? 0) * slowdown,
        };
      case 'Walk':
        return { from: 1, to: slow?.rowsRead ?? 0, takes: (slow?.milliseconds ?? 0) * slowdown };
      case 'Belief':
        return { from: 1, to: Math.round(facts.lastSlow * spacing), takes: 600 };
      default:
        return { from: 0, to: 0, takes: 0 };
    }
  });

  const description = $derived(
    {
      Shop: 'All orders as dots, oldest first. The ones you want are the last rows.',
      Sort: 'Only the last rows, which hold the orders you want, were read.',
      Walk: 'Nearly every order was read before the first one you want.',
      Belief: 'The orders you want spread evenly, so that only the first rows need to be read.',
    }[scene]
  );

  const inkOf = (name: string): ReadonlyArray<number> => {
    const hex = getComputedStyle(document.documentElement).getPropertyValue(name).trim().slice(1);
    const full = hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex;

    return [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16));
  };

  const paint = (canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d');

    if (context === null) return undefined;

    canvas.width = columns;
    canvas.height = rows;

    const image = context.createImageData(columns, rows);

    const inks = {
      rest: inkOf('--color-rule'),
      wanted: inkOf('--color-ink'),
      read: inkOf(scene === 'Sort' ? '--color-blue' : '--color-orange'),
    };

    const { from, to, takes } = trip;

    // WARNING: in one flat ink, a hundred thousand orders look like one box, so neighbours differ a little.
    const set = (order: number, ink: ReadonlyArray<number>): void => {
      const lightness = grain * fixedNoise(order);

      image.data.set(
        [...ink.map((channel) => channel + (paper - channel) * lightness), paper],
        (order - 1) * 4
      );
    };

    for (let order = 1; order <= facts.orders; order += 1) {
      set(order, isWanted(order) ? inks.wanted : inks.rest);
    }

    context.putImageData(image, 0, 0);

    if (to === 0) return undefined;

    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const startedAt = performance.now();
    let reached = from - 1;
    let request = 0;

    const read = (now: number): void => {
      const share = isStill ? 1 : Math.min(1, Math.max(0, now - startedAt) / takes);
      const until = Math.round(from - 1 + (to - from + 1) * share);

      for (let order = reached + 1; order <= until; order += 1) {
        if (scene !== 'Belief' || !isWanted(order)) set(order, inks.read);
      }

      reached = until;
      context.putImageData(image, 0, 0);

      if (share < 1) request = requestAnimationFrame(read);
    };

    request = requestAnimationFrame(read);

    return () => cancelAnimationFrame(request);
  };
</script>

<div
  role="img"
  aria-label={description}
>
  <canvas
    {@attach paint}
    class="block w-full [image-rendering:pixelated]"
    style:aspect-ratio="{columns} / {rows}"
  ></canvas>
</div>
