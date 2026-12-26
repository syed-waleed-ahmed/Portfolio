import { colourOf, fitCanvas, glyphSheet, placesOf, programSoon, texturesOf } from "@/components/ui/gl.ts";

// Draws a film (Film.tsx) in the words it is about, as the portrait is drawn in
// those of the projects: the letters stand still, and light up where something
// is. Every film has one coloured thing in it, in the theme's brightest colour.
//
// Its pictures lie side by side in one image, so the scroll can ask for any of
// them at once, forwards and backwards, which no browser does well with a video.
// The upper half of the image is how light each point is, the lower half says
// what is there at all, shadows included, and which of that is coloured.

const FRAMES = 112;
const ACROSS = 16;
const DOWN = FRAMES / ACROSS;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D strip;
uniform sampler2D text;
uniform sampler2D glyphs;
uniform vec2 size;
uniform vec2 grid;
uniform float shown;   // which picture
uniform vec3 view;     // where the camera looks, and how near it is
uniform vec3 paper;
uniform vec3 ink;
uniform vec3 vivid;
uniform float night;
out vec4 colour;

// How light the picture is at a point, and whether it is the coloured thing.
vec2 film(vec2 uv) {
  uv = view.xy + (uv - view.xy) / view.z;
  vec2 tiles = vec2(${ACROSS}.0, ${DOWN * 2}.0);
  vec2 edge = 0.75 * tiles / vec2(textureSize(strip, 0));
  vec2 tile = vec2(mod(shown, tiles.x), floor(shown / tiles.x)) + clamp(uv, edge, 1.0 - edge);
  return vec2(texture(strip, tile / tiles).r, texture(strip, (tile + vec2(0.0, ${DOWN}.0)) / tiles).r);
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size;
  vec2 cell = floor(uv * grid);
  vec2 seen = mix(film((cell + 0.5) / grid), film(uv), 0.65);
  float hot = smoothstep(0.6, 0.82, seen.g);
  float light = smoothstep(0.03, 1.0, seen.r);
  float there = smoothstep(0.12, 0.34, seen.g);
  float letter = texelFetch(text, ivec2(cell), 0).r * 255.0;
  float mark = texture(glyphs, (vec2(mod(letter, 16.0), floor(letter / 16.0)) + fract(uv * grid)) / vec2(16.0, 6.0)).r;

  // By night the plaster is as solid as it is lit, with the letters brighter
  // still. By day it is paper, and the letters are the shade on it.
  float shade = 1.0 - light;
  vec4 plaster = night > 0.5
    ? vec4(paper, 1.0) * there * clamp(mix(0.05 + 0.8 * pow(light, 1.15), 0.16 + 0.95 * pow(light, 0.7), mark), 0.0, 1.0)
    : vec4(mix(paper, ink, clamp(mix(0.55 * shade * shade, 0.2 + 0.85 * shade, mark), 0.0, 1.0)), 1.0) * there;
  // The one thing it is about is solid, and the letters are cut into it.
  vec4 thing = vec4(vivid * (0.72 + 0.28 * light), 1.0) * there * mix(1.0, 0.72, mark);

  // What stands at the edge of the picture goes on, unseen.
  vec2 rim = smoothstep(vec2(0.0), vec2(0.05), min(uv, 1.0 - uv));
  colour = mix(plaster, thing, hot) * rim.x * rim.y;
}`;

// A point of the picture, from 0 to 1 across and down, and how many times
// nearer than at first the camera is to it.
export type View = readonly [x: number, y: number, near: number];

// It is made in steps, and `free` says when there is a moment for the next one.
export async function reel(canvas: HTMLCanvasElement, strip: ImageBitmap, words: string, free: () => Promise<void>) {
  fitCanvas(null, canvas); // first, or what it is drawn on is made twice
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  // Not every graphics card takes a picture as wide as the strip.
  const program = gl && strip.width <= gl.getParameter(gl.MAX_TEXTURE_SIZE) && (await programSoon(gl, FRAGMENT));
  if (!program) return null;
  await free();
  const where = placesOf(gl, program, ["size", "grid", "shown", "view", "paper", "ink", "vivid", "night"]);
  const turnTo = texturesOf(gl, program, { strip: gl.LINEAR, text: gl.NEAREST, glyphs: gl.LINEAR });
  // All of it at once would hold a phone for a tenth of a second. One of its colours
  // says everything, and takes a quarter of the memory.
  turnTo("strip");
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, strip.width, strip.height);
  const high = Math.ceil(strip.height / DOWN);
  for (let y = 0; y < strip.height; y += high) {
    await free();
    turnTo("strip");
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, strip.width, Math.min(high, strip.height - y), gl.RED, gl.UNSIGNED_BYTE, strip);
  }
  gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  await free();

  // The font has the letters of both languages; the sheet has only ASCII.
  const plain = words.normalize("NFD").replace(/[^\x20-\x7e]/g, "");
  let drawn = "";
  let theme = "";

  const layout = () => {
    const { width, height } = fitCanvas(gl, canvas);
    const high = Math.max(6.5, width / 96);
    const cols = Math.max(1, Math.round(width / (high * 0.6)));
    const rows = Math.max(1, Math.round(height / high));
    const text = Uint8Array.from({ length: cols * rows }, (_, i) => plain.charCodeAt(i % plain.length) - 32);
    turnTo("text");
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cols, rows, 0, gl.RED, gl.UNSIGNED_BYTE, text);
    const h = Math.ceil((canvas.height / rows) * 2);
    const sheet = glyphSheet((canvas.width / cols) * 2, h, `700 ${h * 0.98}px ${getComputedStyle(canvas).fontFamily}`);
    turnTo("glyphs");
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    gl.uniform2f(where.size, canvas.width, canvas.height);
    gl.uniform2f(where.grid, cols, rows);
    drawn = "";
  };

  return {
    layout,
    // The picture nearest to this one, seen from this near, if it is not
    // already there.
    show(frame: number, [x, y, near]: View) {
      const now = document.documentElement.dataset.theme!;
      const next = Math.min(FRAMES - 1, Math.max(0, Math.round(frame)));
      const asked = `${next} ${near.toFixed(3)} ${now}`;
      if (asked === drawn) return;
      drawn = asked;
      if (now !== theme) {
        gl.uniform3f(where.paper, ...colourOf(canvas, "--color-paper"));
        gl.uniform3f(where.ink, ...colourOf(canvas, "--color-print"));
        gl.uniform3f(where.vivid, ...colourOf(canvas, "--color-vivid"));
        gl.uniform1f(where.night, now === "dark" ? 1 : 0);
        theme = now;
      }
      gl.uniform1f(where.shown, next);
      gl.uniform3f(where.view, x, y, near);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
