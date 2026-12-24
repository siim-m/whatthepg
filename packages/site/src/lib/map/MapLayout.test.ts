import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as Atlas from '@wyq/trace/Atlas';
import * as Schema from 'effect/Schema';
import { describe, expect, it } from 'vitest';
import * as Labels from './Labels.ts';
import * as MapLayout from './MapLayout.ts';

const file = new URL('../../../static/atlas/index.json.gz', import.meta.url);

const letterWidth = 6.9;

const layoutAt = (index: Atlas.Index, width: number): MapLayout.MapLayout =>
  MapLayout.make(index, {
    width,
    height: 480,
    columnWidth: width < 640 ? 3.5 : 4.5,
    areaGap: width < 640 ? 6 : 10,
    fileGapLines: 8,
    labelWidth: (name) => name.length * letterWidth + 8,
    laneHeight: 19,
    overhang: 12,
  });

describe.skipIf(!existsSync(file))('the map', () => {
  const read = (): Atlas.Index =>
    Schema.decodeSync(Schema.fromJsonString(Atlas.Index))(
      gunzipSync(readFileSync(file)).toString()
    );

  it.for([336, 366, 744, 796, 1000, 1256, 1416, 1896])(
    'shows every line and every name at %d pixels',
    (width) => {
      const { strips, areas, lineOffsets } = layoutAt(read(), width);

      expect(strips.reduce((total, { lineCount }) => total + lineCount, 0)).toBe(
        lineOffsets.at(-1)
      );
      expect(areas.length).toBe(16);
      expect(Labels.lanesOf(areas.map(({ label }) => label))).toBeLessThanOrEqual(2);
      expect(Math.max(...strips.map((strip) => strip.x + strip.width))).toBeLessThanOrEqual(width);
      expect(Math.max(...strips.map((strip) => strip.y + strip.height))).toBeLessThan(480.01);
    }
  );

  it('finds the line that is drawn at a point, and the nearest one that is wanted', () => {
    const layout = layoutAt(read(), 1416);
    const wanted = 700_000;

    const strip = layout.strips.find(
      ({ firstLine, lineCount }) => wanted >= firstLine && wanted < firstLine + lineCount
    );

    expect(strip).toBeDefined();

    if (strip === undefined) return;

    const place = {
      x: strip.x + 1,
      y: strip.y + ((wanted - strip.firstLine + 0.5) / strip.lineCount) * strip.height,
    };

    const aside = { x: place.x + 15, y: place.y - 12 };
    const isWanted = (at: number): boolean => at === wanted;

    expect(MapLayout.lineAt(layout, place)?.at).toBe(wanted);
    expect(MapLayout.nearestLine(layout, aside, 22, isWanted)?.at).toBe(wanted);
    expect(MapLayout.nearestLine(layout, aside, 10, isWanted)).toBeUndefined();
  });
});
