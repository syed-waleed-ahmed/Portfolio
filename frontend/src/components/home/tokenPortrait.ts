import { words, type Topic } from "@/components/home/tokenText.ts";
import { colourOf, fitCanvas, glyphSheet, inSoftware, placesOf, programOf, readsTrue, texturesOf } from "@/components/ui/gl.ts";

// The portrait is built of the words of the projects. They come down into the
// window as everything on this site does, each letter to its own place, and pile
// up from the shoulders to the hair. The pointer rubs them away and shows the
// photo under them.

const DROP = 0.42; // seconds a letter takes from the top of the picture to its foot
const PILE = 0.95; // seconds from the first row to the last
const APART = 0.4; // seconds between the first column and the last
const DOWN = DROP + PILE + APART;
const GLOWS = 0.35; // seconds for a letter to cool down once it lies there
const COVERED = 0.45; // seconds of the opening film before there is anything to see
const TOUR = 0.6; // seconds on each part of the claim, once the words are there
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
uniform float clock;       // seconds since the first letter fell
uniform vec4 falls;        // drop, pile, apart, glows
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

void main() {
  vec2 uv = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size;
  vec2 cell = floor(uv * grid);
  vec2 inside = fract(uv * grid);

  // A letter lands the later the higher its place is. All of a column fall at one
  // speed, so which of them is passing here follows from the time.
  float begins = falls.x + falls.z * hash(vec3(cell.x, 2.0, 9.0));
  float speed = grid.y / falls.x;
  float between = falls.y / grid.y;
  float lies = clock - begins - (grid.y - cell.y) * between; // seconds, once it does
  float glow = lies < 0.0 ? 1.0 : exp(-5.0 * lies / falls.w);
  vec4 real = texture(photo, uv);
  if (lies < 0.0) {
    float passes = floor((cell.y + speed * (begins + grid.y * between - clock)) / (1.0 + speed * between) + 0.5);
    float now = floor(passes - speed * (begins + (grid.y - passes) * between - clock));
    float tail = now - cell.y;
    bool here = passes >= 0.0 && passes < grid.y && tail >= 0.0 && tail < 2.0
             && texelFetch(cells, ivec2(cell.x, passes), 0).a > 0.02;
    if (!here) {
      colour = real * before;
      return;
    }
    glow = tail > 0.5 ? 0.45 : 1.0;
    cell.y = passes;
  }
  vec4 data = texelFetch(cells, ivec2(cell), 0) * 255.0;
  float tone = data.a / 255.0;
  float held = step(0.02, tone);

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

  float bright = clamp(max(value, max(jolt * 0.7, glow * 0.75 * held)), 0.0, 1.0);
  float ground = night > 0.5 ? 0.56 * pow(bright, 1.25) : 0.7 * pow(bright, 1.8);
  float letters = night > 0.5 ? 0.1 + 1.15 * pow(bright, 0.8) : 0.04 + 1.2 * pow(bright, 1.15);
  float cover = clamp(mix(ground, letters, mark) * smoothstep(0.0, 0.06, value + held), 0.0, 1.0) * mix(smoothstep(0.0, 0.2, uv.y), real.a, down); // they come out of the dark, not over an edge
  vec3 hue = mix(ink, accent, max(max(mine, jolt), glow * step(0.55, hash(vec3(cell, 3.0)))));
  colour = vec4(hue * cover, cover);
}`;

interface Options {
  // Told when the first picture is drawn, and when there is none any more,
  // because the browser has taken the graphics card back.
  onLive: (live: boolean) => void;
  // The part of the claim now lit, during the opening.
  onTour: (topic: Topic) => void;
  animate: boolean;
  // The opening film opens onto it, while the first letters fall: the photo was
  // never seen.
  fromFilm: boolean;
}

export function tokenPortrait(canvas: HTMLCanvasElement, photo: HTMLImageElement, { onLive, onTour, animate, fromFilm }: Options) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl || !readsTrue()) return null;

  const program = programOf(gl, FRAGMENT);
  if (!program) return null;
  const where = placesOf(gl, program, ["size", "grid", "clock", "falls", "before", "stir", "lit", "ink", "accent", "night"]);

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
    if (!width || !height) return;

    const high = Math.max(6, width / 84);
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
    let word = 0;
    let letter = 0;
    for (let i = 0; i < cols * rows; i++) {
      const alpha = pixels[i * 4 + 3]! / 255;
      const light = (0.3 * pixels[i * 4]! + 0.59 * pixels[i * 4 + 1]! + 0.11 * pixels[i * 4 + 2]!) / 255;
      const { text, topic } = words[word % words.length]!;
      if (alpha < 0.5) continue;
      const code = letter < text.length ? text.charCodeAt(letter) - 32 : 0;
      data[i * 4] = code > 0 && code < 95 ? code : 0;
      data[i * 4 + 1] = letter < text.length ? topic : 0;
      data[i * 4 + 2] = (word * 97) % 251;
      data[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0.03, (light - 0.04) / 0.86)));
      if (++letter > text.length) {
        letter = 0;
        word++;
      }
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
  };

  const lit: [number, number, number, number] = [0, 0, 0, 0];
  let wanted: Topic = 0;
  // Without a graphics card the opening would take all the computer has, so
  // there the portrait is finished at once.
  let clock = !animate || inSoftware(gl) ? Infinity : fromFilm ? -COVERED : 0;
  gl.uniform4f(where.falls, DROP, PILE, APART, GLOWS);
  gl.uniform1f(where.before, fromFilm ? 0 : 1);
  let last = 0;
  let frame = 0;
  let shown = false;
  let toured: Topic = 0;
  let pointer: { x: number; y: number } | null = null;
  let stir = 0;
  let inWindow = true;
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
    const touring = clock - DOWN - GLOWS;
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
    if (!animate || clock < DOWN) return;
    stir = Math.min(1, stir + Math.hypot(event.movementX, event.movementY) / 260);
    wake();
  };
  // On a phone nothing points, but the page is scrolled.
  let from = scrollY;
  const scrolled = () => {
    if (animate && inWindow && clock >= DOWN) {
      stir = Math.min(1, stir + Math.abs(scrollY - from) / 500);
      wake();
    }
    from = scrollY;
  };
  const recolour = () => {
    if (document.documentElement.dataset.theme === drawnIn) return;
    theme();
    wake();
  };
  const hero = canvas.closest<HTMLElement>(".hero");
  const seen = new IntersectionObserver(([entry]) => (inWindow = entry!.isIntersecting));
  const resized = new ResizeObserver(() => {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return;
    layout();
    wake();
  });
  const stop = () => {
    cancelAnimationFrame(frame);
    canvas.removeEventListener("pointermove", point);
    canvas.removeEventListener("pointerdown", point);
    canvas.removeEventListener("pointerleave", leave);
    canvas.removeEventListener("pointercancel", leave);
    canvas.removeEventListener("webglcontextlost", lost);
    hero?.removeEventListener("pointermove", stirred);
    removeEventListener("scroll", scrolled);
    removeEventListener("turned", recolour);
    resized.disconnect();
    seen.disconnect();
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
  addEventListener("scroll", scrolled, { passive: true });
  addEventListener("turned", recolour);
  resized.observe(canvas);
  seen.observe(canvas);
  wake();

  return {
    light(topic: Topic) {
      wanted = topic;
      wake();
    },
    stop,
  };
}
