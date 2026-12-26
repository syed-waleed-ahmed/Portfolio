import { FLIGHT } from "@/components/home/handover.ts";
import { words, type Topic } from "@/components/home/tokenText.ts";
import { colourOf, glyphSheet, inSoftware, placesOf, programOf } from "@/components/ui/gl.ts";

// Draws the portrait as a diffusion model would: the photo dissolves into
// noise, then every sampling step brings back a little more of it, until the
// noise has settled into words. The formula is the real one,
// x_t = sqrt(a) * x_0 + sqrt(1 - a) * noise, on one value per character cell.
// The pointer rubs the words away and shows the photo under them.

const STEPS = 24;

const DISSOLVE = 0.55; // seconds, photo to noise
const SAMPLE = 2.35; // seconds, noise to words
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
uniform float dissolve;    // 0 photo, 1 all cells
uniform float signal;      // 0 noise, 1 portrait
uniform float turn;        // which sampling step, to change the noise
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
  vec4 data = texelFetch(cells, ivec2(cell), 0) * 255.0;
  float tone = data.a / 255.0;
  float held = step(0.02, tone);

  vec4 real = texture(photo, uv);
  float gone = texelFetch(rubbed, ivec2(cell), 0).r;
  float still = hash(vec3(cell, 7.0));
  bool asPhoto = still >= dissolve || gone > 0.35 + 0.45 * still;
  if (asPhoto) {
    colour = real;
    return;
  }

  // The noise is a cloud, not a square: it thins out towards the edges.
  vec2 off = (uv - vec2(0.5, 0.52)) / vec2(0.5, 0.52);
  float cloud = smoothstep(1.0, 0.25, length(off));
  // Once settled, a letter carries the photo's own detail and not only its
  // cell's tone: that is what keeps the face a face.
  // The small differences are stretched, as print does for a coarse screen.
  vec3 grey = vec3(0.3, 0.59, 0.11);
  vec4 soft = textureLod(photo, uv, 4.6);
  float local = dot(real.rgb, grey) / max(real.a, 0.01);
  local += 0.9 * (local - dot(soft.rgb, grey) / max(soft.a, 0.2)) * smoothstep(0.6, 0.95, soft.a);
  float fine = clamp((local - 0.04) / 0.86, 0.0, 1.0);
  tone = mix(tone, fine, 0.85 * signal * step(0.5, real.a));
  float target = held * (night > 0.5 ? tone : 1.0 - tone);
  float noise = hash(vec3(cell, 11.0 + turn)) * cloud;
  float value = sqrt(signal) * target + sqrt(1.0 - signal) * noise * 0.8;

  // A word settles whole. Until then its cells show whatever was sampled.
  float when = hash(vec3(data.b, data.b * 3.0, 5.0));
  bool settled = signal >= 0.12 + when * 0.86 && gone < 0.05;
  // Moving the pointer anywhere in the opening makes a few letters guess again.
  float jolt = step(hash(vec3(cell, 53.0 + stir.y)), stir.x * 0.09) * held * step(0.99, signal);
  if (jolt > 0.5) settled = false;
  float letter = settled ? data.r : floor(1.0 + hash(vec3(cell, 31.0 + turn + stir.y + floor(gone * 9.0))) * 93.0);
  vec2 at = (vec2(mod(letter, 16.0), floor(letter / 16.0)) + inside) / vec2(16.0, 6.0);
  float mark = texture(glyphs, at).r;

  int topic = int(data.g + 0.5);
  float mine = topic == 1 ? lit.y : topic == 2 ? lit.z : topic == 3 ? lit.w : 0.0;
  value = mix(value, value * 0.42, lit.x * (1.0 - step(0.01, mine)));
  value = mix(value, max(value, 0.72) * held, mine);

  float bright = clamp(max(value, jolt * 0.7), 0.0, 1.0);
  float ground = night > 0.5 ? 0.56 * pow(bright, 1.25) : 0.7 * pow(bright, 1.8);
  float letters = night > 0.5 ? 0.1 + 1.15 * pow(bright, 0.8) : 0.04 + 1.2 * pow(bright, 1.15);
  float cover = clamp(mix(ground, letters, mark) * smoothstep(0.0, 0.06, value + held), 0.0, 1.0) * mix(1.0, real.a, held * signal);
  vec3 hue = mix(ink, accent, max(max(mine, jolt), (1.0 - signal) * step(0.93, hash(vec3(cell, 3.0)))));
  colour = vec4(hue * cover, cover);
}`;

interface Options {
  // The first picture is drawn.
  onLive: () => void;
  // The part of the claim now lit, during the opening.
  onTour: (topic: Topic) => void;
  animate: boolean;
  // The opening film's characters are on their way here: they are the noise,
  // so the photo is not shown first.
  fromFilm: boolean;
}

export function tokenPortrait(canvas: HTMLCanvasElement, photo: HTMLImageElement, { onLive, onTour, animate, fromFilm }: Options) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;

  const program = programOf(gl, FRAGMENT);
  if (!program) return null;
  const where = placesOf(gl, program, ["size", "grid", "dissolve", "signal", "turn", "stir", "lit", "ink", "accent", "night"]);

  const textures = ["cells", "rubbed", "glyphs", "photo"].map((name, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    const filter = unit < 2 ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
    return unit;
  });
  const [CELLS, RUBBED, GLYPHS, PHOTO] = textures as [number, number, number, number];
  const use = (unit: number) => gl.activeTexture(gl.TEXTURE0 + unit);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  use(PHOTO);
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
  function theme() {
    gl!.uniform3f(where.ink, ...colourOf(canvas, "--color-ink-strong"));
    gl!.uniform3f(where.accent, ...colourOf(canvas, "--color-accent"));
    drawnIn = document.documentElement.dataset.theme;
    gl!.uniform1f(where.night, drawnIn === "dark" ? 1 : 0);
  }

  function layout() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl!.viewport(0, 0, canvas.width, canvas.height);

    const high = Math.max(6, width / 84);
    cols = Math.round(width / (high * 0.6));
    rows = Math.round(height / high);

    // One tone a cell, stretched to the photo's own range.
    const small = document.createElement("canvas");
    small.width = cols;
    small.height = rows;
    const draw = small.getContext("2d", { willReadFrequently: true })!;
    draw.imageSmoothingQuality = "high";
    draw.drawImage(photo, 0, 0, cols, rows);
    const pixels = draw.getImageData(0, 0, cols, rows).data;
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
    use(CELLS);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, cols, rows, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, data);

    const w = Math.ceil((canvas.width / cols) * 2);
    const h = Math.ceil((canvas.height / rows) * 2);
    const sheet = glyphSheet(w, h, `700 ${h * 0.98}px ${getComputedStyle(canvas).fontFamily}`);
    use(GLYPHS);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, sheet);

    rub = new Float32Array(cols * rows);
    rubBytes = new Uint8Array(cols * rows);
    gl!.uniform2f(where.size, canvas.width, canvas.height);
    gl!.uniform2f(where.grid, cols, rows);
  }

  const lit: [number, number, number, number] = [0, 0, 0, 0];
  let wanted: Topic = 0;
  // Without a graphics card the opening would take all the computer has, so
  // there the portrait is finished at once.
  let clock = !animate || inSoftware(gl) ? Infinity : fromFilm ? DISSOLVE - FLIGHT : 0;
  let last = 0;
  let frame = 0;
  let shown = false;
  let toured: Topic = 0;
  let pointer: { x: number; y: number } | null = null;
  let stir = 0;

  function rubAt(x: number, y: number, seconds: number) {
    let busy = false;
    const radius = Math.max(46, width * 0.13);
    for (let i = 0; i < rub.length; i++) {
      let value = rub[i]!;
      if (pointer) {
        const dx = ((i % cols) + 0.5) * (width / cols) - x;
        const dy = (Math.floor(i / cols) + 0.5) * (height / rows) - y;
        const near = 1 - Math.hypot(dx, dy) / radius;
        if (near > 0) value = Math.max(value, Math.min(1, near * 2.4));
        else value = Math.max(0, value - seconds / FADE);
      } else value = Math.max(0, value - seconds / FADE);
      if (value > 0) busy = true;
      rub[i] = value;
      rubBytes[i] = value * 255;
    }
    return busy;
  }

  function draw(now: number) {
    frame = 0;
    const seconds = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    clock += seconds;

    const sampled = Math.min(1, Math.max(0, (clock - DISSOLVE) / SAMPLE));
    const step = Math.floor(sampled * STEPS + 1e-6);
    if (!shown) onLive();
    shown = true;
    const touring = clock - DISSOLVE - SAMPLE - 0.15;
    const stop = touring >= 0 && touring < TOUR * 3 ? ((Math.floor(touring / TOUR) + 1) as Topic) : 0;
    if (stop !== toured) onTour((toured = stop));

    const aim = wanted || stop;
    let moving = clock < DISSOLVE + SAMPLE + 0.15 + TOUR * 3;
    for (const topic of [1, 2, 3] as const) {
      const goal = aim === topic ? 1 : 0;
      const next = lit[topic] + (goal - lit[topic]) * Math.min(1, seconds * 14);
      lit[topic] = Math.abs(goal - next) < 0.01 ? goal : next;
      if (lit[topic] !== goal) moving = true;
    }
    lit[0] = Math.max(lit[1], lit[2], lit[3]);
    if (rubAt(pointer?.x ?? 0, pointer?.y ?? 0, seconds)) moving = true;

    stir = Math.max(0, stir - seconds * 0.9);
    if (stir > 0) moving = true;

    use(RUBBED);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.R8, cols, rows, 0, gl!.RED, gl!.UNSIGNED_BYTE, rubBytes);
    // Slow at first and slow at the end, in whole steps.
    const eased = step / STEPS;
    gl!.uniform1f(where.dissolve, (fromFilm ? 1 : Math.min(1, clock / DISSOLVE)) * 1.001);
    gl!.uniform1f(where.signal, clock < DISSOLVE ? 0 : eased * eased * (3 - 2 * eased));
    gl!.uniform1f(where.turn, clock < DISSOLVE ? Math.floor(clock * 16) + 40 : step);
    gl!.uniform2f(where.stir, stir, Math.floor(now / 90) % 97);
    gl!.uniform4f(where.lit, ...lit);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    if (moving) wake();
    else last = 0;
  }

  const wake = () => {
    frame ||= requestAnimationFrame(draw);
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
    if (!animate || clock < DISSOLVE + SAMPLE) return;
    stir = Math.min(1, stir + Math.hypot(event.movementX, event.movementY) / 260);
    wake();
  };
  // On a phone nothing points, but the page is scrolled.
  let from = scrollY;
  const scrolled = () => {
    if (animate && clock >= DISSOLVE + SAMPLE) {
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
  const opening = canvas.closest<HTMLElement>(".hero");
  const resized = new ResizeObserver(() => {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return;
    layout();
    wake();
  });

  theme();
  layout();
  canvas.addEventListener("pointermove", point);
  canvas.addEventListener("pointerdown", point);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("pointercancel", leave);
  opening?.addEventListener("pointermove", stirred);
  addEventListener("scroll", scrolled, { passive: true });
  addEventListener("turned", recolour);
  resized.observe(canvas);
  wake();

  return {
    light(topic: Topic) {
      wanted = topic;
      wake();
    },
    stop() {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointermove", point);
      canvas.removeEventListener("pointerdown", point);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("pointercancel", leave);
      opening?.removeEventListener("pointermove", stirred);
      removeEventListener("scroll", scrolled);
      removeEventListener("turned", recolour);
      resized.disconnect();
    },
  };
}
