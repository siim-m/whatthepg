import type { LitLines } from './LineCounts.ts';
import type { MapLayout } from './MapLayout.ts';

const textureWidth = 2048;

const vertexSource = `#version 300 es
in vec2 corner;
in vec4 place;
in vec2 span;
uniform vec2 viewport;
uniform vec3 view;
out vec2 at;
flat out vec2 lines;
flat out vec2 pixels;

void main() {
  at = corner;
  lines = span;
  pixels = place.zw * view.z;
  vec2 position = (place.xy + corner * place.zw) * view.z + view.xy;
  gl_Position = vec4(position / viewport * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
precision highp usampler2D;
in vec2 at;
flat in vec2 lines;
flat in vec2 pixels;
uniform usampler2D shapes;
uniform usampler2D litA;
uniform usampler2D litB;
uniform vec2 time;
uniform vec3 paper;
uniform vec3 quiet;
uniform vec3 inkA;
uniform vec3 inkB;
uniform vec3 inkBoth;
uniform float hasBoth;
out vec4 color;

const int width = ${textureWidth};

ivec2 texel(int line) {
  return ivec2(line % width, line / width);
}

void main() {
  float perPixel = lines.y / pixels.y;
  float middle = at.y * lines.y;
  int samples = clamp(int(ceil(perPixel)), 1, 24);
  float first = middle - perPixel * 0.5;
  float columnPixels = 100.0 / pixels.x;
  float column = at.x * 100.0;
  float shade = 0.0;
  float a = 0.0;
  float b = 0.0;
  float freshA = 0.0;
  float freshB = 0.0;

  for (int i = 0; i < samples; i++) {
    float line = first + (float(i) + 0.5) * perPixel / float(samples);

    if (line < 0.0 || line >= lines.y) continue;

    ivec2 where = texel(int(lines.x + line));
    uint shape = texelFetch(shapes, where, 0).r;
    float start = float(shape >> 4u) * 3.0;
    float end = start + float(shape & 15u) * 6.0;
    float cover = clamp((min(end, column + columnPixels * 0.5) - max(start, column - columnPixels * 0.5)) / columnPixels, 0.0, 1.0);
    float gap = perPixel < 0.5 ? smoothstep(0.0, 0.18, fract(line)) * smoothstep(1.0, 0.72, fract(line)) : 1.0;

    shade += cover * gap / float(samples);

    float whenA = float(texelFetch(litA, where, 0).r) / 65535.0;
    float whenB = float(texelFetch(litB, where, 0).r) / 65535.0;
    float fill = perPixel < 1.0 ? cover * gap : 1.0;

    if (whenA > 0.0 && whenA <= time.x) {
      a = max(a, fill);
      freshA = max(freshA, exp(-(time.x - whenA) * 90.0));
    }
    if (whenB > 0.0 && whenB <= time.y) {
      b = max(b, fill);
      freshB = max(freshB, exp(-(time.y - whenB) * 90.0));
    }
  }

  vec3 base = mix(paper, quiet, shade);
  vec3 ink = hasBoth > 0.5 ? (a > 0.0 && b > 0.0 ? inkBoth : (a > 0.0 ? inkA : inkB)) : inkA;
  float amount = max(a, b);

  color = vec4(mix(base, ink, amount), 1.0);
}`;

export interface MapColors {
  readonly paper: Color;
  readonly quiet: Color;
  readonly a: Color;
  readonly b: Color;
  readonly both: Color;
}

export type Color = readonly [red: number, green: number, blue: number];

/** Where the map sits on the canvas, in device pixels, and how much it is enlarged. */
export interface View {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export interface MapRenderer {
  readonly setLayout: (layout: MapLayout) => void;
  /** Lights up to two runs; `events` is how many events each one's clock covers. */
  readonly setRuns: (
    runs: ReadonlyArray<{ readonly lit: LitLines; readonly events: number }>
  ) => void;
  /** Draws lines first reached up to each clock, from 0 to 1. */
  readonly draw: (view: View, clocks: readonly [a: number, b: number]) => void;
  readonly dispose: () => void;
}

const compile = (gl: WebGL2RenderingContext): WebGLProgram | undefined => {
  const program = gl.createProgram();

  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ] as const) {
    const shader = gl.createShader(type);

    if (shader === null) return undefined;

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS) !== true) return undefined;

    gl.attachShader(program, shader);
  }

  gl.linkProgram(program);

  return gl.getProgramParameter(program, gl.LINK_STATUS) === true ? program : undefined;
};

/** Draws the map with WebGL; undefined where the browser can't, which leaves the canvas of no use to others. */
export const make = (
  canvas: HTMLCanvasElement,
  shapes: Uint8Array,
  colors: MapColors,
  onLost: () => void
): MapRenderer | undefined => {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });

  if (gl === null) return undefined;

  const program = compile(gl);

  if (program === undefined) return undefined;

  canvas.addEventListener('webglcontextlost', onLost);
  const height = Math.ceil(shapes.length / textureWidth);

  const uniform = (name: string): WebGLUniformLocation | null =>
    gl.getUniformLocation(program, name);

  const uniforms = {
    viewport: uniform('viewport'),
    view: uniform('view'),
    time: uniform('time'),
    hasBoth: uniform('hasBoth'),
  };

  gl.useProgram(program);

  for (const [name, color] of [
    ['paper', colors.paper],
    ['quiet', colors.quiet],
    ['inkA', colors.a],
    ['inkB', colors.b],
    ['inkBoth', colors.both],
  ] as const) {
    gl.uniform3f(uniform(name), ...color);
  }

  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  const makeTexture = (unit: number, name: string): void => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.uniform1i(uniform(name), unit);
  };

  const shapePixels = new Uint8Array(textureWidth * height);

  shapePixels.set(shapes);
  makeTexture(0, 'shapes');
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R8UI,
    textureWidth,
    height,
    0,
    gl.RED_INTEGER,
    gl.UNSIGNED_BYTE,
    shapePixels
  );

  const uploadLit = (unit: number, times: Uint16Array): void => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R16UI,
      textureWidth,
      height,
      0,
      gl.RED_INTEGER,
      gl.UNSIGNED_SHORT,
      times
    );
  };

  for (const [unit, name] of [
    [1, 'litA'],
    [2, 'litB'],
  ] as const) {
    makeTexture(unit, name);
    uploadLit(unit, new Uint16Array(textureWidth * height));
  }

  const corners = gl.createBuffer();
  const instances = gl.createBuffer();

  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');

  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, instances);

  for (const [name, size, offset] of [
    ['place', 4, 0],
    ['span', 2, 16],
  ] as const) {
    const location = gl.getAttribLocation(program, name);

    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 24, offset);
    gl.vertexAttribDivisor(location, 1);
  }

  let stripCount = 0;
  let hasBoth = false;

  return {
    setLayout: (layout) => {
      const rows = new Float32Array(layout.strips.length * 6);

      for (const [index, strip] of layout.strips.entries()) {
        rows.set(
          [strip.x, strip.y, strip.width, strip.height, strip.firstLine, strip.lineCount],
          index * 6
        );
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, instances);
      gl.bufferData(gl.ARRAY_BUFFER, rows, gl.STATIC_DRAW);
      stripCount = layout.strips.length;
    },
    setRuns: (runs) => {
      hasBoth = runs.length > 1;

      for (const [index, unit] of [1, 2].entries()) {
        const run = runs[index];
        const times = new Uint16Array(textureWidth * height);

        if (run !== undefined) {
          for (const [at, line] of run.lit.lines.entries()) {
            times[line] = 1 + Math.round(((run.lit.firstEvent[at] ?? 0) / run.events) * 65000);
          }
        }

        uploadLit(unit, times);
      }
    },
    draw: (view, clocks) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(...colors.paper, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uniforms.viewport, canvas.width, canvas.height);
      gl.uniform3f(uniforms.view, view.x, view.y, view.scale);
      gl.uniform2f(uniforms.time, ...clocks);
      gl.uniform1f(uniforms.hasBoth, hasBoth ? 1 : 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, stripCount);
    },
    dispose: () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
};
