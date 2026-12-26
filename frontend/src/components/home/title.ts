import { FLIGHT } from "@/components/home/handover.ts";
import { colourOf, glyphSheet, inSoftware, placesOf, programOf } from "@/components/ui/gl.ts";

// The line in the opening film (Opening.tsx). Characters come out of the storm,
// each finds its place, and the letters they make are compiled, from left to
// right, into the site's own type. The listing they are set in is the shader
// below: the line is written in the code that draws it. Its last word turns
// red, opens, and closes as another one, and a comment is typed under it. Then
// it breaks up, the characters go round with the film's pages, and they land as
// the noise that the portrait is drawn from (tokenPortrait.ts).
//
// Everything here follows from the time alone, so any moment can be drawn.

// Seconds from the start of the film.
const HOME = 0.05; // the first character leaves the storm
const COMPILE = 0.9; // the letters begin to close
const AGAIN = 2; // the last word is opened, and closes on the other one
const TYPE = 2.45; // the comment is typed
const TYPED = 3.3; // and all of it is there, however long it is
const BURST = 3.8; // the line breaks up
export const LEAVES = 4.5; // the characters set off for the portrait

// The film is black while the line stands, and waits there for this long.
export const HOLD = { from: 2.1, for: 0.55 };
const DEPTH = 5; // sheets of code behind the front of a letter

const VERTEX = `#version 300 es
precision highp float;
precision highp int;

// This is the code that writes the line you are looking at.
layout(location = 0) in vec4 spot; // place, character, turn in the comment (-1 the line, -2 its last word)
uniform vec2 size;
uniform vec2 cell;
uniform vec2 slot;   // a character of the comment
uniform vec4 box;    // round the words
uniform vec4 clock;  // now, home, compile, burst
uniform vec3 last;   // the last word: from where, how wide, when opened again
uniform float off_;  // off to the portrait
uniform vec4 nest;   // where the portrait is, and how wide it reaches
uniform vec2 caret;
uniform vec2 look;   // where the pointer turns it
uniform float typed;
uniform float layer;
uniform float ring;  // how wide the pages of the film go round
out vec2 inside;
out vec2 onWords;
flat out float letter;
flat out vec4 state; // set, compiled, heat, light
flat out float kind;
flat out vec2 swap;  // turned red, taken over

const float TURN = 6.2831853;

float hash(float a, float b) {
  uvec3 q = uvec3(gl_InstanceID, int(a), int(b));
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
  float now = clock.x;
  kind = spot.w < 0.0 ? 0.0 : spot.w < 90.0 ? 1.0 : 2.0; // line, comment, caret
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  float a = hash(1.0, layer), b = hash(2.0, layer);
  float c = hash(3.0, layer), d = hash(4.0, layer), e = hash(7.0, layer);
  float reach = length(size) * 0.5;
  float eye = reach * 1.3;
  float across = (spot.x - box.x) / box.z;

  // The storm: a tunnel of characters that rush past.
  float leaves = clock.y + across * 0.4 + d * 0.25;
  float deep = reach * 4.5;
  float far = mod(c * deep + min(now, leaves) * reach * 1.9, deep);
  float round_ = a * TURN + min(now, leaves) * 0.5;
  vec3 storm = vec3(cos(round_), sin(round_), 0.0);
  storm *= reach * mix(0.2, 0.95, sqrt(b));
  storm.z = far - deep + eye * 0.93;

  // Home: its own cell, on a sheet that swings round to face you.
  float flown = clamp((now - leaves) / 0.7, 0.0, 1.0);
  float home = 1.0 - pow(1.0 - flown, 4.0);
  float swing = 1.0 - eased((now - clock.y) / 1.8);
  float yaw = -0.62 * swing + 0.05 * sin(now * 0.9) + look.x;
  float pitch = 0.3 * swing + look.y;
  vec2 shift = (corner - 0.5) * (kind == 2.0 ? slot : cell);
  vec3 edge = vec3(shift, 0.0);
  vec3 place = vec3(kind == 2.0 ? caret : spot.xy, -layer * cell.y * 0.75);
  edge.xz = turned(yaw) * edge.xz;
  edge.yz = turned(pitch) * edge.yz;
  place.xz = turned(yaw) * place.xz;
  place.yz = turned(pitch) * place.yz;
  place.z += swing * reach * 0.25;

  // The burst: once round, clockwise, and into the ring of pages.
  float from = length(place.xy);
  float wait = 0.22 * from / reach + 0.12 * b;
  float gone = clamp((now - clock.w - wait) / 0.75, 0.0, 1.0);
  if (gone > 0.0) {
    float angle = atan(place.y, place.x) + gone * gone * (2.6 + c * 1.6);
    angle += max(0.0, now - clock.w - wait - 0.75) * 0.8;
    float wide = mix(from, ring * mix(0.74, 1.1, a), eased(gone));
    place.xy = vec2(cos(angle), sin(angle)) * wide;
    place.z += sin(gone * 3.1416) * (d - 0.3) * reach * 0.7;
  }

  // And off to the portrait, as the noise it is drawn from.
  float off = clamp((now - off_ - c * 0.14) / (FLIGHT - 0.14), 0.0, 1.0);
  vec2 seat = nest.xy + vec2(cos(a * TURN), sin(a * TURN)) * nest.zw * sqrt(b) * 0.85;
  place.xy = mix(place.xy, seat, eased(off));

  float loose = max(1.0 - home, eased(gone * 3.0));
  float spin = (d - 0.5) * 7.0 * (1.0 - home) + gone * (c - 0.5) * 9.0;
  vec2 lie = turned(spin) * shift * mix(mix(1.0, 1.7, loose), 0.9, off);
  place = mix(storm, place, home) + mix(edge, vec3(lie, 0.0), loose);

  float w = 1.0 - place.z / eye;
  gl_Position = vec4(place.xy * vec2(2.0, -2.0) / size, 0.0, w);

  // What it shows: any character on the way, its own when it is there.
  float beat = floor(now * 15.0 + d * 9.0);
  float settled = step(leaves + 0.5 + a * 0.35, now) * step(gone, 0.0);
  float shut = clock.z + across * 0.4 + b * 0.16;
  float inWord = step(spot.w, -1.5);
  float since = mix(-9.0, now - last.z - (spot.x - last.x) / last.y * 0.16 - b * 0.07, inWord);
  float again = smoothstep(0.0, 0.04, since) * smoothstep(0.24, 0.16, since);
  swap = vec2(inWord * smoothstep(-0.26, -0.18, now - last.z), step(0.12, since));
  settled *= 1.0 - step(0.2, again);
  float shutting = smoothstep(0.0, 0.1, now - shut) * (1.0 - again);
  float heat = max(exp(-max(0.0, now - shut) * 5.0) * step(shut, now), swap.y * exp(-max(0.0, since - 0.2) * 4.0));
  letter = mix(floor(1.0 + hash(6.0, beat) * 93.0), spot.z, settled);
  float fog = smoothstep(-deep, -deep * 0.25, storm.z - eye) * smoothstep(0.06, 0.3, w);
  float light = mix(fog * mix(0.25, 1.0, e * e), 1.0, home) * mix(1.0, mix(0.3, 0.9, e), eased(gone));
  if (layer > 0.0) light *= mix(1.0, 0.62 - layer * 0.085, home);
  if (layer > 1.0) light *= 1.0 - eased(gone * 1.4);
  light *= 1.0 - smoothstep(0.7, 1.0, off);
  if (kind == 1.0) {
    shutting = 1.0;
    heat = 0.0;
    light *= step(spot.w, typed) * step(1.0, home);
  }
  if (kind > 0.0 && layer > 0.0) light = 0.0;
  if (kind == 2.0) light = step(0.0, typed) * step(gone, 0.0) * step(0.5, fract(now * 1.2 + 0.4) + step(typed, 12.0));
  state = vec4(1.0 - loose, layer > 0.0 ? 0.0 : shutting * (1.0 - eased(gone * 6.0)), heat, light);
  inside = corner;
  onWords = (spot.xy + shift - box.xy) / box.zw;
}`.replace("(FLIGHT - 0.14)", (FLIGHT - 0.14).toFixed(2));

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D glyphs;
uniform sampler2D words;
uniform vec3 ground;
uniform vec3 ink;
uniform vec3 accent;
uniform vec3 alarm;
uniform float front;
in vec2 inside;
in vec2 onWords;
flat in float letter;
flat in vec4 state;
flat in float kind;
flat in vec2 swap;
out vec4 colour;

void main() {
  if (state.w <= 0.0) discard;
  vec2 at = (vec2(mod(letter, 16.0), floor(letter / 16.0)) + inside) / vec2(16.0, 6.0);
  float mark = texture(glyphs, at).r;
  vec4 drawn = texture(words, onWords);
  float shape = kind > 1.5 ? 1.0 : mix(drawn.r, drawn.g, swap.y);

  // In its place a character is cut to the letter it stands in.
  float cut = mix(1.0, shape, state.x);
  vec3 lit = kind > 0.5 ? accent : mix(ink, accent, front > 0.5 ? state.z : 0.75);
  lit = mix(lit, alarm, swap.x * (1.0 - swap.y));
  vec3 sheet = mix(ground, lit, 0.13);
  float cover = mix(mark, 1.0, state.x * front);
  vec3 code = mix(sheet, lit, max(mark, 1.0 - state.x * front));
  vec3 hue = mix(code, lit, state.y);
  cover = max(cover, state.y) * cut * state.w;
  colour = vec4(hue * cover, cover);
}`;

// The code as one long line, for the letters to be set in.
const LISTING = (VERTEX + FRAGMENT).replace(/\s+/g, " ");

interface Line {
  text: string;
  x: number;
  y: number;
  font: string;
}

interface Said {
  before: string;
  // The word under it, and the one that takes its place.
  first: string;
  then: string;
  comment: string;
}

// The words as one block: two lines as large as the screen allows, and the
// comment at its foot, as wide as the block or smaller.
function compose(pen: CanvasRenderingContext2D, width: number, height: number, sans: string, mono: string, words: Said) {
  const large = (size: number) => `800 ${size}px ${sans}`;
  const small = (size: number) => `500 ${size}px ${mono}`;
  const wide = (text: string, font: string) => {
    pen.font = font;
    return pen.measureText(text).width / 100;
  };
  const step = wide("0", small(100)); // the advance of the monospace, in em
  const word = Math.max(wide(words.first, large(100)), wide(words.then, large(100)));
  const measure = Math.max(word, wide(words.before, large(100)));
  const tall = 2.15;
  const size = Math.min((width * 0.86) / measure, (height * 0.74) / tall);
  const left = (-measure * size) / 2;
  const top = (-tall * size) / 2 + size * 0.71;
  const lines: Line[] = [{ text: words.before, x: left, y: top, font: large(size) }];
  const last = { x: left, y: top + size * 0.96, w: word * size, font: large(size) };
  const high = Math.min((measure * size) / ((words.comment.length + 0.7) * step), size * 0.3);
  const comment: Line = { text: words.comment, x: left + size * 0.04, y: last.y + size * 0.2 + high, font: small(high) };
  return { lines, comment, last, size, slot: { w: step * high, h: high } };
}

export function title(canvas: HTMLCanvasElement, words: Said) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  // Without a graphics card it would not move but stutter.
  if (!gl || inSoftware(gl)) return null;
  const program = programOf(gl, FRAGMENT, VERTEX);
  if (!program) return null;
  const where = placesOf(gl, program, [
    "size",
    "cell",
    "slot",
    "box",
    "clock",
    "last",
    "off_",
    "nest",
    "caret",
    "look",
    "typed",
    "layer",
    "ring",
    "ground",
    "ink",
    "accent",
    "alarm",
    "front",
    "glyphs",
    "words",
  ]);
  const styles = getComputedStyle(canvas);
  const sans = getComputedStyle(document.body).fontFamily;
  const mono = styles.fontFamily;
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  gl.viewport(0, 0, canvas.width, canvas.height);

  const { lines, comment, last, size, slot } = compose(pen, width, height, sans, mono, words);
  const high = Math.min(14, Math.max(5.5, size / 21));
  const cell = { w: high * 0.6, h: high };

  // The words, drawn once: the letters are cut from this. Red holds them with
  // the first word, green with the one that takes its place, blue both words.
  const pad = high * 2;
  const x = lines[0]!.x - pad;
  const y = lines[0]!.y - size * 0.85;
  const cols = Math.ceil((-2 * lines[0]!.x + pad * 2) / cell.w);
  const rows = Math.ceil((comment.y + size * 0.3 - y) / cell.h);
  const box = { w: cols * cell.w, h: rows * cell.h };
  pen.canvas.width = Math.round(box.w * ratio);
  pen.canvas.height = Math.round(box.h * ratio);
  pen.setTransform(pen.canvas.width / box.w, 0, 0, pen.canvas.height / box.h, 0, 0);
  pen.translate(-x, -y);
  pen.fillRect(x, y, box.w, box.h);
  pen.globalCompositeOperation = "lighter";
  for (const [colour, { text, x: at, y: foot, font }] of [
    ...[...lines, comment].map((line) => ["yellow", line] as const),
    ["magenta", { ...last, text: words.first }],
    ["aqua", { ...last, text: words.then }],
  ] as const) {
    pen.fillStyle = colour;
    pen.font = font;
    pen.fillText(text, at, foot);
  }
  const drawn = pen.getImageData(0, 0, pen.canvas.width, pen.canvas.height);

  // A character for every cell that a letter touches.
  const spots: number[] = [];
  let next = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x0 = Math.floor((col / cols) * drawn.width);
      const x1 = Math.ceil(((col + 1) / cols) * drawn.width);
      const y0 = Math.floor((row / rows) * drawn.height);
      const y1 = Math.ceil(((row + 1) / rows) * drawn.height);
      const seen = [false, false, false]; // red, green, blue
      for (let line = y0; line < y1; line++) {
        for (let i = (line * drawn.width + x0) * 4; i < (line * drawn.width + x1) * 4; i++) if (i % 4 < 3 && drawn.data[i]!) seen[i % 4] = true;
      }
      if (!seen.includes(true)) continue;
      const cx = x + (col + 0.5) * cell.w;
      const cy = y + (row + 0.5) * cell.h;
      const typed = cy > comment.y - slot.h && cx > comment.x - slot.w * 0.2;
      const turn = typed ? Math.max(0, Math.floor((cx - comment.x) / slot.w)) : seen[2] ? -2 : -1;
      spots.push(cx, cy, LISTING.charCodeAt(next++ % LISTING.length) - 32, turn);
    }
  }
  spots.push(0, 0, 0, 99); // the caret
  const count = spots.length / 4;

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spots), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(0, 1);

  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const glyph = Math.ceil(high * ratio * 2.4);
  [glyphSheet(glyph * 0.6, glyph, `700 ${glyph * 0.98}px ${mono}`), pen.canvas].forEach((source, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, unit ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  });
  gl.uniform1i(where.glyphs, 0);
  gl.uniform1i(where.words, 1);
  gl.uniform2f(where.size, width, height);
  gl.uniform2f(where.cell, cell.w, cell.h);
  gl.uniform2f(where.slot, slot.w * 0.86, slot.h * 0.92);
  gl.uniform4f(where.box, x, y, box.w, box.h);
  gl.uniform3f(where.last, last.x, last.w, AGAIN);
  gl.uniform1f(where.off_, LEAVES);
  gl.uniform3f(where.ground, ...colourOf(canvas, "--color-bg"));
  gl.uniform3f(where.ink, ...colourOf(canvas, "--color-ink-strong"));
  gl.uniform3f(where.accent, ...colourOf(canvas, "--color-accent"));
  gl.uniform3f(where.alarm, ...colourOf(canvas, "--color-danger"));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  return {
    // The line at this many seconds. In CSS pixels from the middle of the
    // screen: the radius of the film's ring, and the middle and the reach of
    // the portrait's noise. The pointer turns it, from -1 to 1 on both axes.
    draw(time: number, ring: number, nest: readonly [number, number, number, number], look = { x: 0, y: 0 }) {
      const typed = time < TYPE ? -1 : Math.floor(((time - TYPE) / (TYPED - TYPE)) * comment.text.length);
      const along = Math.min(Math.max(typed, 0), comment.text.length);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4f(where.clock, time, HOME, COMPILE, BURST);
      gl.uniform4f(where.nest, ...nest);
      gl.uniform2f(where.caret, comment.x + (along + 0.55) * slot.w, comment.y - slot.h * 0.33);
      gl.uniform2f(where.look, look.x * 0.09, look.y * 0.06);
      gl.uniform1f(where.typed, typed - 1);
      gl.uniform1f(where.ring, ring);
      for (let layer = DEPTH; layer >= 0; layer--) {
        gl.uniform1f(where.layer, layer);
        gl.uniform1f(where.front, layer ? 0 : 1);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      }
    },
  };
}
