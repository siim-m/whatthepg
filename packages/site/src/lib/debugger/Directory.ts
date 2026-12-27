import * as Atlas from '@whatthepg/trace/Atlas';
import type { Trace } from '@whatthepg/trace/Trace';
import * as Functions from '#lib/map/Functions.ts';

export const directoryOf = (atlas: Atlas.Atlas, trace: Trace) => {
  const { frames } = trace;
  const byFunction = new Map<number, number[]>();
  const functions = Functions.of(atlas);
  const original = (id: number) => functions.copiesOf(id)[0] ?? id;

  for (let frame = 0; frame < frames.count; frame++) {
    const canonical = original(frames.functionIndex[frame] ?? 0);
    const entries = byFunction.get(canonical);

    if (entries) entries.push(frame);
    else byFunction.set(canonical, [frame]);
  }

  const list = Functions.calledBy(atlas, [trace]).map(({ functionIndex: id, calls }) => {
    const name = Atlas.nameOf(atlas, id);
    const file = Atlas.pathOf(atlas, id);

    return {
      id,
      name,
      file,
      key: (name + ' ' + file).toLowerCase(),
      count: calls[0] ?? 0,
      frames: byFunction.get(id) ?? [],
    };
  });

  const items = new Map(list.map((item) => [item.id, item]));

  return { list, get: (id: number) => items.get(original(id)) };
};

export type Entry = ReturnType<typeof directoryOf>['list'][number];
