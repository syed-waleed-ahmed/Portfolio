import { words, type Topic } from "@/components/home/tokenText.ts";
import { colourOf, fitCanvas, glyphSheet, inSoftware, placesOf, programOf, readsTrue, texturesOf } from "@/components/ui/gl.ts";
import { COMING, REACH, rush, THERE } from "@/components/ui/rush.ts";

// The portrait is built of the words of the projects. They are the code that
// runs behind the page: line by line it comes in from both sides at full speed,
// stops, and is the picture, and the page goes on writing (layout/flow.ts). The
// pointer rubs the words away and shows the photo under them.

const GLOWS = 0.35; // seconds for a letter to cool down once it is there
const TOUR = 0.6; // seconds on each part of the claim, once the words are there
const COVERED = 0.45; // seconds of the opening film before there is anything to see
const FADE = 0.9; // seconds for rubbed-out words to come back

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D cells;   // character, topic, word, tone
uniform sampler2D rubbed;  // how far each cell is rubbed away
uniform sampler2D glyphs;
uniform sampler2D photo;
uniform vec2 size;
uniform vec2 grid;
uniform float clock;       // seconds since the first line set out
uniform float glows;
uniform float reach;       // widths of the picture a line comes from
uniform float beside;      // how much of it is next to the copy
uniform float before;      // 1 where the photo is there before the words
uniform vec2 stir;         // how much the pointer stirs the hero, and a beat
uniform vec4 lit;          // how far each topic is lit; x is their maximum
uniform vec3 ink;
uniform vec3 accent;
uniform float night;
out vec4 colour;

float hash(vec3 p) {
  uvec3 q = uvec3(p) * uvec3(1597334677u, 3812015801u, 2798796415u);
  uint n = (q.x ^ q.y ^ q.z) * 1597334677u;
  n = (n ^ (n >> 15)) * 2654435769u;
  return float(n ^ (n >> 13)) / 4294967295.0;
}

${COMING}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size;
  vec2 cell = floor(uv * grid);
  vec2 inside = fract(uv * grid);

  // A line comes from both sides, and its halves meet somewhere in the middle.
  float away = far(cell.y, clock);
  float seam = grid.x * mix(0.35, 0.65, hash(vec3(cell.y, 42.0, 0.0)));
  float side = cell.x < seam ? 1.0 : -1.0;
  float from = cell.x + side * floor(away * reach * grid.x);
  vec4 real = texture(photo, uv);
  if (away == 1.0 || (from < seam) != (cell.x < seam)) {
    colour = real * before;
    return;
  }
  cell.x = from;
  float lies = clock - arrives(cell.y); // seconds, once it does
  float moves = smoothstep(0.0, 0.04, away);
  float glow = exp(-5.0 * max(0.0, lies) / glows);
  vec4 data = texelFetch(cells, ivec2(cell), 0) * 255.0;
  float tone = data.a / 255.0;
  float held = max(step(0.02, tone), moves);

  float gone = texelFetch(rubbed, ivec2(cell), 0).r;
  float still = hash(vec3(cell, 7.0));
  if (gone > 0.35 + 0.45 * still) {
    colour = real;
    return;
  }

  // Where it lies, a letter carries the photo's own detail and not only its
  // cell's tone: that is what keeps the face a face.
  // The small differences are stretched, as print does for a coarse screen.
  vec3 grey = vec3(0.3, 0.59, 0.11);
  vec4 soft = textureLod(photo, uv, 4.6);
  float local = dot(real.rgb, grey) / max(real.a, 0.01);
  local += 0.9 * (local - dot(soft.rgb, grey) / max(soft.a, 0.2)) * smoothstep(0.6, 0.95, soft.a);
  float fine = clamp((local - 0.04) / 0.86, 0.0, 1.0);
  float down = step(0.0, lies);
  tone = mix(tone, fine, 0.85 * down * step(0.5, real.a));
  float value = held * (night > 0.5 ? tone : 1.0 - tone);

  // Moving the pointer anywhere in the opening makes a few letters guess again.
  float jolt = step(hash(vec3(cell, 53.0 + stir.y)), stir.x * 0.09) * held * down;
  bool settled = gone < 0.05 && jolt < 0.5;
  float letter = settled ? data.r : floor(1.0 + hash(vec3(cell, 31.0 + stir.y + floor(gone * 9.0))) * 93.0);
  vec2 at = (vec2(mod(letter, 16.0), floor(letter / 16.0)) + inside) / vec2(16.0, 6.0);
  float mark = texture(glyphs, at).r;

  int topic = int(data.g + 0.5);
  float mine = topic == 1 ? lit.y : topic == 2 ? lit.z : topic == 3 ? lit.w : 0.0;
  value = mix(value, value * 0.42, lit.x * (1.0 - step(0.01, mine)));
  value = mix(value, max(value, 0.72) * held, mine);
  value = mix(value, 0.5 + 0.5 * hash(vec3(cell.y, data.b, 5.0)), moves); // on its way it is code, not yet a face

  float bright = clamp(max(value, max(jolt * 0.7, glow * 0.75 * held)), 0.0, 1.0);
  float ground = night > 0.5 ? 0.56 * pow(bright, 1.25) : 0.7 * pow(bright, 1.8);
  float letters = night > 0.5 ? 0.1 + 1.15 * pow(bright, 0.8) : 0.04 + 1.2 * pow(bright, 1.15);
  float cover = clamp(mix(ground * (1.0 - moves), letters, mark) * smoothstep(0.0, 0.06, value + held), 0.0, 1.0) * mix(real.a, smoothstep(0.0, beside, uv.x), moves);
  vec3 hue = mix(ink, accent, max(max(mine, jolt), glow * step(0.55, hash(vec3(cell, 3.0)))));
  colour = vec4(hue * cover, cover) + real * before * moves * (1.0 - cover);
}`;

interface Options {
  // Told when the first picture is drawn, and when there is none any more,
  // because the browser has taken the graphics card back.
  onLive: (live: boolean) => void;
  // The part of the claim now lit, during the opening.
  onTour: (topic: Topic) => void;
  animate: boolean;
  // Whether the opening film gives way to it: then there is no photo before the
  // words, and the first line waits until there is something to see.
  fromFilm: boolean;
}

export function tokenPortrait(canvas: HTMLCanvasElement, photo: HTMLImageElement, { onLive, onTour, animate, fromFilm }: Options) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl || !readsTrue()) return null;

  const program = programOf(gl, FRAGMENT);
  if (!program) return null;
  const where = placesOf(gl, program, ["size", "grid", "clock", "glows", "reach", "beside", "before", "stir", "lit", "ink", "accent", "night"]);

  const turnTo = texturesOf(gl, program, { cells: gl.NEAREST, rubbed: gl.NEAREST, glyphs: gl.LINEAR, photo: gl.LINEAR });
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  turnTo("photo");
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

  let cols = 0;
  let rows = 0;
  let rub = new Float32Array(0);
  let rubBytes = new Uint8Array(0);
  let width = 0;
  let height = 0;

  let drawnIn: string | undefined;
  const theme = () => {
    gl.uniform3f(where.ink, ...colourOf(canvas, "--color-ink-strong"));
    gl.uniform3f(where.accent, ...colourOf(canvas, "--color-accent"));
    drawnIn = document.documentElement.dataset.theme;
    gl.uniform1f(where.night, drawnIn === "dark" ? 1 : 0);
  };

  const layout = () => {
    ({ width, height } = fitCanvas(gl, canvas));
    // A window that is being turned or divided has no room for a letter for a moment.
    const high = Math.max(6, width / 84);
    if (width < high || height < high) return;

    cols = Math.round(width / (high * 0.6));
    rows = Math.round(height / high);

    // One tone a cell, stretched to the photo's own range.
    const small = document.createElement("canvas");
    small.width = cols;
    small.height = rows;
    const pen = small.getContext("2d", { willReadFrequently: true })!;
    pen.imageSmoothingQuality = "high";
    pen.drawImage(photo, 0, 0, cols, rows);
    const pixels = pen.getImageData(0, 0, cols, rows).data;
    const data = new Uint8Array(cols * rows * 4);
    // The picture is read as one text, and so is what is only seen on its way.
    const reader = () => {
      let word = 0;
      let letter = 0;
      return () => {
        const { text, topic } = words[word % words.length]!;
        const code = letter < text.length ? text.charCodeAt(letter) - 32 : 0;
        const read = [code > 0 && code < 95 ? code : 0, letter < text.length ? topic : 0, (word * 97) % 251];
        if (++letter > text.length) {
          letter = 0;
          word++;
        }
        return read;
      };
    };
    const [inside, outside] = [reader(), reader()];
    for (let i = 0; i < cols * rows; i++) {
      const alpha = pixels[i * 4 + 3]! / 255;
      const light = (0.3 * pixels[i * 4]! + 0.59 * pixels[i * 4 + 1]! + 0.11 * pixels[i * 4 + 2]!) / 255;
      data.set((alpha < 0.5 ? outside : inside)(), i * 4);
      if (alpha >= 0.5) data[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0.03, (light - 0.04) / 0.86)));
    }
    turnTo("cells");
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);

    const w = Math.ceil((canvas.width / cols) * 2);
    const h = Math.ceil((canvas.height / rows) * 2);
    const sheet = glyphSheet(w, h, `700 ${h * 0.98}px ${getComputedStyle(canvas).fontFamily}`);
    turnTo("glyphs");
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);

    rub = new Float32Array(cols * rows);
    rubBytes = new Uint8Array(cols * rows);
    turnTo("rubbed");
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cols, rows, 0, gl.RED, gl.UNSIGNED_BYTE, rubBytes);
    gl.uniform2f(where.size, canvas.width, canvas.height);
    gl.uniform2f(where.grid, cols, rows);
    gl.uniform1f(where.beside, canvas.getBoundingClientRect().left > 1 ? 0.2 : 0.001);
  };

  const lit: [number, number, number, number] = [0, 0, 0, 0];
  let wanted: Topic = 0;
  // Without a graphics card the opening would take all the computer has, so
  // there the portrait is finished at once.
  let clock = !animate || inSoftware(gl) ? Infinity : fromFilm ? -COVERED : 0;
  gl.uniform1f(where.glows, GLOWS);
  gl.uniform1f(where.reach, REACH);
  gl.uniform1f(where.before, fromFilm ? 0 : 1);
  let last = 0;
  let frame = 0;
  let shown = false;
  let toured: Topic = 0;
  let pointer: { x: number; y: number } | null = null;
  let stir = 0;
  let rubbed = false;

  // Rubs away what is under the pointer and lets the rest come back. Says whether
  // anything is still away.
  // Whether anything changed: under a pointer that lies still nothing does.
  const rubAway = (seconds: number) => {
    let changed = false;
    rubbed = false;
    const radius = Math.max(46, width * 0.13);
    for (let i = 0; i < rub.length; i++) {
      const x = ((i % cols) + 0.5) * (width / cols);
      const y = (Math.floor(i / cols) + 0.5) * (height / rows);
      const near = pointer ? 1 - Math.hypot(x - pointer.x, y - pointer.y) / radius : 0;
      const value = near > 0 ? Math.max(rub[i]!, Math.min(1, near * 2.4)) : Math.max(0, rub[i]! - seconds / FADE);
      if (value > 0) rubbed = true;
      if (value !== rub[i]) changed = true;
      rub[i] = value;
      rubBytes[i] = value * 255;
    }
    return changed;
  };

  const draw = (now: number) => {
    frame = 0;
    const seconds = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    clock += seconds;

    if (!shown) onLive(true);
    shown = true;
    rush.at = clock;
    const touring = clock - THERE - GLOWS;
    const stop = touring >= 0 && touring < TOUR * 3 ? ((Math.floor(touring / TOUR) + 1) as Topic) : 0;
    if (stop !== toured) {
      toured = stop;
      onTour(toured);
    }

    const aim = wanted || stop;
    let moving = touring < TOUR * 3;
    for (const topic of [1, 2, 3] as const) {
      const goal = aim === topic ? 1 : 0;
      const next = lit[topic] + (goal - lit[topic]) * Math.min(1, seconds * 14);
      lit[topic] = Math.abs(goal - next) < 0.01 ? goal : next;
      if (lit[topic] !== goal) moving = true;
    }
    lit[0] = Math.max(lit[1], lit[2], lit[3]);
    // Only while there is something to rub, or it comes back.
    if ((pointer || rubbed) && rubAway(seconds)) {
      turnTo("rubbed");
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cols, rows, 0, gl.RED, gl.UNSIGNED_BYTE, rubBytes);
      moving = true;
    }

    stir = Math.max(0, stir - seconds * 0.9);
    if (stir > 0) moving = true;

    gl.uniform1f(where.clock, Math.min(clock, 60));
    gl.uniform2f(where.stir, stir, Math.floor(now / 90) % 97);
    gl.uniform4f(where.lit, ...lit);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (moving) wake();
    else last = 0;
  };

  const wake = () => {
    if (!gl.isContextLost()) frame ||= requestAnimationFrame(draw);
  };
  const point = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
    wake();
  };
  const leave = () => {
    pointer = null;
    wake();
  };
  const stirred = (event: PointerEvent) => {
    if (!animate || clock < THERE) return;
    stir = Math.min(1, stir + Math.hypot(event.movementX, event.movementY) / 260);
    wake();
  };
  const recolour = () => {
    if (document.documentElement.dataset.theme === drawnIn) return;
    theme();
    layout();
    wake();
  };
  const hero = canvas.closest<HTMLElement>(".hero");
  const resized = new ResizeObserver(() => {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return;
    layout();
    wake();
  });
  const stop = () => {
    cancelAnimationFrame(frame);
    rush.at = Infinity;
    canvas.removeEventListener("pointermove", point);
    canvas.removeEventListener("pointerdown", point);
    canvas.removeEventListener("pointerleave", leave);
    canvas.removeEventListener("pointercancel", leave);
    canvas.removeEventListener("webglcontextlost", lost);
    hero?.removeEventListener("pointermove", stirred);
    removeEventListener("turned", recolour);
    resized.disconnect();
  };
  const lost = () => {
    stop();
    onTour(0);
    onLive(false);
  };

  theme();
  layout();
  canvas.addEventListener("pointermove", point);
  canvas.addEventListener("pointerdown", point);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("pointercancel", leave);
  canvas.addEventListener("webglcontextlost", lost);
  hero?.addEventListener("pointermove", stirred);
  addEventListener("turned", recolour);
  resized.observe(canvas);
  Object.assign(rush, { at: clock, bare: fromFilm });
  dispatchEvent(new Event("rushes"));
  wake();

  return {
    light(topic: Topic) {
      wanted = topic;
      wake();
    },
    stop,
  };
}
