import { part, smooth } from "@/components/ui/ease.ts";
import { colourOf, fitCanvas, glyphSheet, inSoftware, placesOf, programOf, texturesOf } from "@/components/ui/gl.ts";

// Words as tall as the window, found in a wall of code: the code is the shader
// below, which draws them. From close by it can only be read as code, and from
// where the camera ends it reads as two lines and a comment under them
// (CodeWall.tsx).

// Seconds from the start.
const CLEAR = 0.8; // the code outside the letters begins to go
const COMPILE = 1.05; // the letters begin to close
const BACK = 1.75; // the camera is where it stays
export const SET = 1.6; // and they can be read

const NEAR = 8; // how many times larger the wall is at the start
const DEPTH = 18; // sheets behind the front of a letter, close enough to be its side

const VERTEX = `#version 300 es
precision highp float;
precision highp int;

// This is the code that writes the line you are looking at.
layout(location = 0) in vec4 spot; // where, which character, in a letter or not
uniform vec2 size;
uniform vec2 cell;
uniform vec4 box;    // round the words
uniform vec4 clock;  // now, clear, compile, and how near the wall is
uniform vec4 block;  // the caret
uniform vec2 still;  // the place on the wall that the camera keeps in view
uniform bool caret;
uniform float layer; // 0 is the front of a letter
out vec2 inside;
out vec2 onWords;
flat out float letter;
flat out vec3 state; // cut to its letter, solid, heat
flat out vec2 light; // as a part of the wall, and how much of it is the accent

float hash(float a, float b) {
  uvec3 q = uvec3(int(a), int(b), 7);
  q *= uvec3(1597334677u, 3812015801u, 2798796415u);
  uint n = (q.x ^ q.y ^ q.z) * 1597334677u;
  n = (n ^ (n >> 15)) * 2654435769u;
  return float(n ^ (n >> 13)) / 4294967295.0;
}

mat2 turned(float a) {
  return mat2(cos(a), sin(a), -sin(a), cos(a));
}

float eased(float x) {
  x = clamp(x, 0.0, 1.0);
  return x * x * (3.0 - 2.0 * x);
}

void main() {
  float now = clock.x, near = clock.w;
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 shift = (corner - 0.5) * (caret ? block.zw : cell);
  vec2 flat_ = caret ? block.xy + shift : spot.xy + shift;

  // You stand close to the wall and look along it. Then it turns to face you
  // and goes back to where all of it can be read.
  float swing = 1.0 - eased(now / 1.9);
  float eye = length(size) * 0.65;
  float yaw = -0.7 * swing + 0.045 * sin(now * 1.1);
  float pitch = 0.3 * swing;
  vec3 place = vec3(caret ? flat_ : still + (flat_ - still) * near, -layer * cell.y * 0.22);
  place.xz = turned(yaw) * place.xz;
  place.yz = turned(pitch) * place.yz;
  float w = 1.0 - place.z / eye;
  gl_Position = vec4(place.xy * vec2(2.0, -2.0) / size, 0.0, w);

  inside = corner;
  onWords = (spot.xy + shift - box.xy) / box.zw;
  letter = spot.z;
  state = vec3(0.0);
  light = vec2(1.0);
  if (caret) return;

  // Every line of it is being written, and some are ahead.
  vec2 at = floor(spot.xy / cell + 0.5);
  float wide = size.x * 0.5 / near;
  float front = (now * 2.2 - hash(at.y, 1.0) * 0.7) * 2.3 - 1.3;
  float ahead = front - (spot.x - still.x) / wide;
  float newest = step(ahead * wide, cell.x);

  // From this distance only the letters stay.
  float across = clamp((spot.x - box.x) / box.z, -0.3, 1.3);
  float grain = hash(at.x, at.y);
  float alone = eased((now - clock.y - across * 0.3 - grain * 0.1) / 0.5);
  float shut = now - clock.z - across * 0.35 - grain * 0.12;

  float code = letter + 32.0;
  bool digit = code > 47.0 && code < 58.0;
  bool word = code > 64.0 && code < 91.0 || code > 96.0 && code < 123.0;
  float wall = digit ? 1.0 : word ? 0.75 : 0.45;
  wall *= clamp(1.5 / (w * w), 0.0, 1.0) * smoothstep(0.05, 0.3, w);

  light.x = layer > 0.0 ? 0.0 : step(0.0, ahead) * wall;
  light.y = digit ? 1.0 : 0.0;
  if (spot.w < 0.5 && alone >= 1.0) gl_Position = vec4(2.0);
  state.x = alone;
  state.y = layer > 0.0 ? 0.0 : max(smoothstep(0.0, 0.1, shut), newest);
  state.z = max(exp(-max(0.0, shut) * 5.0) * step(0.0, shut), newest);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D glyphs;
uniform sampler2D words;
uniform vec4 box;
uniform vec2 typed;  // how far the comment is written, and where it begins
uniform vec3 ground;
uniform vec3 ink;
uniform vec3 accent;
uniform bool caret;
uniform float layer;
in vec2 inside;
in vec2 onWords;
flat in float letter;
flat in vec3 state;
flat in vec2 light;
out vec4 colour;

void main() {
  if (caret) {
    colour = vec4(accent, 1.0);
    return;
  }
  vec2 at = (vec2(mod(letter, 16.0), floor(letter / 16.0)) + inside) / vec2(16.0, 6.0);
  float mark = texture(glyphs, at).r;

  vec2 here = box.xy + onWords * box.zw;
  bool below = here.y > typed.y;
  float shape = texture(words, onWords).r * (below ? step(here.x, typed.x) : 1.0);

  // In its place a character is cut to the letter it stands in.
  if (layer > 0.0) {
    float side = below ? 0.0 : shape * state.x;
    colour = vec4(mix(accent, ground, 0.45 + 0.022 * layer) * side, side);
    return;
  }
  float hot = below ? 1.0 : state.z;
  vec3 lit = mix(ink, accent, mix(max(light.y, state.z), hot, state.x));
  float filled = state.x * shape;
  vec3 code = mix(mix(ground, lit, 0.13), lit, max(mark, 1.0 - filled));
  float solid = state.y * (state.x > 0.0 ? shape : 1.0);
  float full = max(mix(mark, 1.0, filled), solid) * mix(light.x, shape, state.x);
  colour = vec4(mix(code, lit, solid) * full, full);
}`;

// The code as one long line, for the wall to be written with.
const LISTING = (VERTEX + FRAGMENT).replace(/\s+/g, " ");

export interface Said {
  before: string;
  // The word under it.
  word: string;
  comment: string;
}

type Block = readonly [x: number, y: number, width: number, height: number];

// One moment of it.
interface Moment {
  now: number;
  // How many letters of the comment are written.
  noted: number;
  // The caret, once it is there.
  caret?: Block;
}

// The words as one block: two lines as large as the screen allows, and the
// comment at its foot, as wide as the block or smaller. In CSS pixels from the
// middle of the canvas, with a margin at its side.
function compose(pen: CanvasRenderingContext2D, width: number, height: number, sans: string, mono: string, words: Said, margin: number) {
  const large = (size: number) => `800 ${size}px ${sans}`;
  const small = (size: number) => `500 ${size}px ${mono}`;
  const wide = (text: string, font: string) => {
    pen.font = font;
    return pen.measureText(text).width;
  };
  const step = wide("0", small(100)) / 100; // the advance of the monospace, in em
  // The caret stands at the end of the longest word.
  const measure = Math.max(...[words.before, words.word].map((text) => wide(text, large(100)) / 100)) + 0.3;
  const tall = 2.15;
  const size = Math.min((width - 2 * margin) / measure, (height * 0.72) / tall);
  const left = margin - width / 2;
  const top = (-tall * size) / 2 + size * 0.71;
  const foot = top + size * 0.96;
  const high = Math.min((measure * size) / ((words.comment.length + 1.7) * step), size * 0.3);
  const comment = { x: left + size * 0.04, y: foot + size * 0.2 + high, font: small(high), step: step * high, high };
  return { size, left, top, foot, right: left + measure * size, font: large(size), comment, end: left + wide(words.word, large(size)) };
}

export function wall(canvas: HTMLCanvasElement, words: Said, margin: number) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  // Without a graphics card it would not move but stutter.
  if (!gl || inSoftware(gl)) return null;
  const program = programOf(gl, FRAGMENT, VERTEX);
  if (!program) return null;
  const where = placesOf(gl, program, ["size", "cell", "box", "clock", "block", "still", "caret", "layer", "typed", "ground", "ink", "accent"]);
  const sans = getComputedStyle(document.body).fontFamily;
  const mono = getComputedStyle(canvas).fontFamily;
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;

  const { width, height, ratio } = fitCanvas(gl, canvas);
  const { size, left, top, foot, right, font, comment, end } = compose(pen, width, height, sans, mono, words, margin);
  const high = Math.min(14, Math.max(5.5, size / 21));
  const cell = { w: high * 0.6, h: high };

  // The words, drawn once: the letters are cut from this.
  const start = Math.floor(left / cell.w) - 2;
  const cols = Math.ceil(right / cell.w) + 2 - start;
  const rows = Math.ceil((comment.y + size * 0.3 - top + size * 0.85) / cell.h);
  const x = start * cell.w;
  const y = Math.round((top - size * 0.85) / cell.h) * cell.h;
  const box = { w: cols * cell.w, h: rows * cell.h };
  pen.canvas.width = Math.round(box.w * ratio);
  pen.canvas.height = Math.round(box.h * ratio);
  pen.setTransform(pen.canvas.width / box.w, 0, 0, pen.canvas.height / box.h, 0, 0);
  pen.translate(-x, -y);
  pen.fillRect(x, y, box.w, box.h);
  pen.fillStyle = "white";
  for (const [text, at, base, face] of [
    [words.before, left, top, font],
    [words.word, left, foot, font],
    [words.comment, comment.x, comment.y, comment.font],
  ] as const) {
    pen.font = face;
    pen.fillText(text, at, base);
  }
  const drawn = pen.getImageData(0, 0, pen.canvas.width, pen.canvas.height);
  const touched = (col: number, row: number) => {
    if (col < 0 || row < 0 || col >= cols || row >= rows) return false;
    const x0 = Math.floor((col / cols) * drawn.width);
    const x1 = Math.ceil(((col + 1) / cols) * drawn.width);
    const y1 = Math.ceil(((row + 1) / rows) * drawn.height);
    for (let line = Math.floor((row / rows) * drawn.height); line < y1; line++)
      for (let i = (line * drawn.width + x0) * 4; i < (line * drawn.width + x1) * 4; i += 4) if (drawn.data[i]!) return true;
    return false;
  };

  // The wall: a character for every cell of the screen and a little more, and
  // those that stand in a letter first, for they are drawn more than once.
  const letters: number[] = [];
  const others: number[] = [];
  const aside = Math.ceil((width * 0.62) / cell.w);
  const above = Math.ceil((height * 0.62) / cell.h);
  const line = Math.round(y / cell.h);
  let next = 0;
  for (let row = -above; row < above; row++)
    for (let col = -aside; col < aside * 1.4; col++) {
      const character = LISTING.charCodeAt(next++ % LISTING.length) - 32;
      const inside = touched(col - start, row - line);
      if (inside || character) (inside ? letters : others).push((col + 0.5) * cell.w, (row + 0.5) * cell.h, character, Number(inside));
    }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([...letters, ...others]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(0, 1);

  const turnTo = texturesOf(gl, program, { glyphs: gl.LINEAR, words: gl.LINEAR });
  const glyph = Math.ceil(high * ratio * 6); // it is seen from close by, and from far away
  turnTo("glyphs");
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glyphSheet(glyph * 0.6, glyph, `700 ${glyph * 0.98}px ${mono}`));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  turnTo("words");
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pen.canvas);
  gl.uniform2f(where.size, width, height);
  gl.uniform2f(where.cell, cell.w, cell.h);
  gl.uniform4f(where.box, x, y, box.w, box.h);
  gl.uniform2f(where.still, left + size * 0.4, 0);
  const theme = () => {
    gl.uniform3f(where.ground, ...colourOf(canvas, "--color-bg"));
    gl.uniform3f(where.ink, ...colourOf(canvas, "--color-ink-strong"));
    gl.uniform3f(where.accent, ...colourOf(canvas, "--color-accent"));
  };
  theme();
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    width,
    height,
    theme,
    // Where the caret stands: at the end of the word, and in the comment after
    // so many letters.
    at: {
      end: [end + size * 0.13, foot - size * 0.35, size * 0.11, size * 0.86] as Block,
      note: (letters: number): Block => [
        comment.x + (letters + 0.55) * comment.step,
        comment.y - comment.high * 0.33,
        comment.step * 0.86,
        comment.high * 0.96,
      ],
    },
    draw({ now, noted, caret }: Moment) {
      const near = Math.exp(Math.log(NEAR) * (1 - smooth(part(now, 0.1, BACK))));
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4f(where.clock, now, CLEAR, COMPILE, near);
      gl.uniform2f(where.typed, comment.x + noted * comment.step, foot + size * 0.24);
      gl.uniform1i(where.caret, 0);
      for (let layer = now > CLEAR ? DEPTH : 0; layer >= 0; layer--) {
        gl.uniform1f(where.layer, layer);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, (letters.length + (layer ? 0 : others.length)) / 4);
      }
      if (!caret) return;
      gl.uniform1i(where.caret, 1);
      gl.uniform4f(where.block, ...caret);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
    },
  };
}
