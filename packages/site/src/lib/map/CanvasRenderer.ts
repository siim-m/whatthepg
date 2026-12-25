import type { MapLayout, Strip } from './MapLayout.ts';
import type { Color, MapColors, MapRenderer } from './MapRenderer.ts';

const indentStep = 3;

const lengthStep = 6;

const columnsOfText = 100;

const maxSamples = 12;

const fullByte = 255;

const cssOf = (color: Color): string =>
  `rgb(${color.map((channel) => Math.round(channel * fullByte)).join(' ')})`;

interface Mark {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly firstReached: readonly [a: number | undefined, b: number | undefined];
}

/** Draws the map without WebGL, for browsers that don't have it or keep it switched off. */
export const make = (
  canvas: HTMLCanvasElement,
  shapes: Uint8Array,
  colors: MapColors
): MapRenderer | undefined => {
  const context = canvas.getContext('2d');

  if (context === null) return undefined;

  const inks = { a: cssOf(colors.a), b: cssOf(colors.b), both: cssOf(colors.both) };
  let layout: MapLayout | undefined;
  let runs: Parameters<MapRenderer['setRuns']>[0] = [];
  let background: ImageData | undefined;
  let marks: ReadonlyArray<Mark> | undefined;

  const shadeStrip = (image: ImageData, strip: Strip, scale: number): void => {
    const left = Math.round(strip.x * scale);
    const width = Math.max(1, Math.round(strip.width * scale));
    const top = Math.round(strip.y * scale);
    const height = Math.max(1, Math.round(strip.height * scale));
    const linesPerPixel = strip.lineCount / height;
    const samples = Math.min(maxSamples, Math.max(1, Math.ceil(linesPerPixel)));

    for (let row = 0; row < height; row += 1) {
      for (let column = 0; column < width; column += 1) {
        const from = (column / width) * columnsOfText;
        const to = ((column + 1) / width) * columnsOfText;
        let covered = 0;

        for (let sample = 0; sample < samples; sample += 1) {
          const line = Math.floor((row + (sample + 0.5) / samples) * linesPerPixel);
          const shape = shapes[strip.firstLine + line] ?? 0;
          const start = (shape >> 4) * indentStep;
          const end = start + (shape & 15) * lengthStep;

          covered += Math.max(0, Math.min(end, to) - Math.max(start, from)) / (to - from);
        }

        const share = covered / samples;
        const at = ((top + row) * image.width + left + column) * 4;

        for (let channel = 0; channel < 3; channel += 1) {
          const [paper = 0, quiet = 0] = [colors.paper[channel], colors.quiet[channel]];

          image.data[at + channel] = (paper + (quiet - paper) * share) * fullByte;
        }
      }
    }
  };

  const shade = (scale: number): ImageData => {
    const image = context.createImageData(canvas.width, canvas.height);
    const [red, green, blue] = colors.paper.map((channel) => channel * fullByte);
    const paper = Uint8ClampedArray.of(red ?? 0, green ?? 0, blue ?? 0, fullByte);

    new Uint32Array(image.data.buffer).fill(new Uint32Array(paper.buffer)[0] ?? 0);

    for (const strip of layout?.strips ?? []) shadeStrip(image, strip, scale);

    return image;
  };

  const findMarks = (strips: ReadonlyArray<Strip>, scale: number): ReadonlyArray<Mark> => {
    const whenOf = runs.map(({ lit, events }) => {
      const when = new Map<number, number>();

      for (const [at, line] of lit.lines.entries()) {
        when.set(line, (lit.firstEvent[at] ?? 0) / events);
      }

      return when;
    });

    const lit = Uint32Array.from(new Set(whenOf.flatMap((when) => [...when.keys()]))).toSorted();

    const firstFrom = (line: number): number => {
      let [low, high] = [0, lit.length];

      while (low < high) {
        const middle = (low + high) >> 1;

        if ((lit[middle] ?? 0) < line) low = middle + 1;
        else high = middle;
      }

      return low;
    };

    return strips.flatMap((strip) => {
      const lineHeight = strip.height / strip.lineCount;

      return Array.from(
        lit.subarray(firstFrom(strip.firstLine), firstFrom(strip.firstLine + strip.lineCount)),
        (line) => ({
          x: strip.x,
          y: strip.y + (line - strip.firstLine) * lineHeight,
          width: strip.width,
          height: Math.max(lineHeight, 1 / scale),
          firstReached: [whenOf[0]?.get(line), whenOf[1]?.get(line)] as const,
        })
      );
    });
  };

  return {
    setLayout: (wanted) => {
      if (wanted === layout) return;

      layout = wanted;
      background = undefined;
      marks = undefined;
    },
    setRuns: (wanted) => {
      runs = wanted;
      marks = undefined;
    },
    draw: (scale, clock) => {
      // WARNING: shading a million lines takes a slow phone a second, so it is done once for a layout and not for each query.
      if (background?.width !== canvas.width || background.height !== canvas.height) {
        background = shade(scale);
        marks = undefined;
      }

      marks ??= findMarks(layout?.strips ?? [], scale);

      context.setTransform(1, 0, 0, 1, 0, 0);
      context.putImageData(background, 0, 0);
      context.setTransform(scale, 0, 0, scale, 0, 0);

      for (const { x, y, width, height, firstReached } of marks) {
        const [a, b] = firstReached.map((when) => when !== undefined && when <= clock);

        if (a !== true && b !== true) continue;

        context.fillStyle = a === true && b === true ? inks.both : a === true ? inks.a : inks.b;
        context.fillRect(x, y, width, height);
      }
    },
    dispose: () => undefined,
  };
};
