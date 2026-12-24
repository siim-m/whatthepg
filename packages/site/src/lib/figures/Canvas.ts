/** What drawing on a canvas takes: a pen that counts in the page's pixels, and the style sheet's inks. */
export interface Canvas {
  readonly context: CanvasRenderingContext2D;
  readonly color: (name: string) => string;
  readonly monospace: string;
}

/** Empties a canvas and gives it a size, at the resolution of the screen; undefined while there is no room. */
export const prepare = (
  canvas: HTMLCanvasElement,
  width: number,
  height: number
): Canvas | undefined => {
  const context = canvas.getContext('2d');

  if (context === null || width === 0) return undefined;

  const scale = devicePixelRatio;
  const style = getComputedStyle(document.documentElement);

  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  context.setTransform(scale, 0, 0, scale, 0, 0);

  return {
    context,
    color: (name) => style.getPropertyValue(`--color-${name}`),
    monospace: style.getPropertyValue('--font-mono'),
  };
};
