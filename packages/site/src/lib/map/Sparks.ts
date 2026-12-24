import type * as Atlas from '@wyq/trace/Atlas';
import type { Run } from '#lib/run/Run.ts';
import { type MapLayout, type Place, placeOf } from './MapLayout.ts';

interface Spark {
  readonly from: Place;
  readonly to: Place;
  readonly born: number;
}

const lifetime = 520;

const maxPerFrame = 14;

const bend = 0.18;

/** Draws calls as arcs that jump over the map from the caller to the function it calls. */
export interface Sparks {
  /** Adds the calls made up to `event`, then draws those that are still fading. */
  readonly draw: (event: number, now: number) => void;
  readonly restart: (event: number) => void;
}

export const make = (
  context: CanvasRenderingContext2D,
  atlas: Atlas.Atlas,
  layout: MapLayout,
  { trace }: Run,
  color: string,
  scale: number
): Sparks => {
  const { frames } = trace;
  const places = new Map<number, Place | undefined>();
  let sparks: Array<Spark> = [];
  let next = 0;

  const placeOfFunction = (functionIndex: number): Place | undefined => {
    if (!places.has(functionIndex)) {
      places.set(
        functionIndex,
        placeOf(
          layout,
          atlas.index.fileOf[functionIndex] ?? 0,
          atlas.index.lines[functionIndex] ?? 1
        )
      );
    }

    return places.get(functionIndex);
  };

  const add = (event: number, now: number): void => {
    const first = next;

    while (next < frames.count && (frames.start[next] ?? 0) <= event) next += 1;

    const stride = Math.max(1, Math.ceil((next - first) / maxPerFrame));

    for (let frame = first; frame < next; frame += stride) {
      const parent = frames.parent[frame] ?? -1;

      if (parent === -1) continue;

      const from = placeOfFunction(frames.functionIndex[parent] ?? 0);
      const to = placeOfFunction(frames.functionIndex[frame] ?? 0);

      if (from !== undefined && to !== undefined) sparks.push({ from, to, born: now });
    }
  };

  return {
    restart: (event) => {
      sparks = [];
      next = 0;

      while (next < frames.count && (frames.start[next] ?? 0) <= event) next += 1;
    },
    draw: (event, now) => {
      add(event, now);
      sparks = sparks.filter(({ born }) => now - born < lifetime);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, layout.width, layout.height);
      context.strokeStyle = color;
      context.fillStyle = color;
      context.lineWidth = 1.25;

      for (const { from, to, born } of sparks) {
        const age = (now - born) / lifetime;
        const lift = Math.hypot(to.x - from.x, to.y - from.y) * bend + 12;

        context.globalAlpha = (1 - age) ** 2 * 0.75;
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 - lift, to.x, to.y);
        context.stroke();
        context.beginPath();
        context.arc(to.x, to.y, 2.5 * (1 - age) + 1, 0, Math.PI * 2);
        context.fill();
      }

      context.globalAlpha = 1;
    },
  };
};
