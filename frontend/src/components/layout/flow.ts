import { ground } from "@/components/layout/turn.ts";
import { smooth } from "@/components/ui/ease.ts";
import { colourOf, glyphSheet, inSoftware, placesOf, programOf } from "@/components/ui/gl.ts";
import { COMING, REACH, rush, THERE } from "@/components/ui/rush.ts";
import { byFinger } from "@/later.ts";

// Behind every page, a program types itself out: the listing is this file's
// own shader, so what draws the background is what the background says. Many
// lines are written at once; each fades behind its caret. It keeps clear of
// whatever is written on the page. Between two sections the page's ground changes colour (turn.ts),
// character by character, from the pointer outwards.
//
// It never moves on its own for longer than five seconds, so it needs no pause
// control (WCAG 2.2.2): the opening ends, and after that the pointer, a press
// and scrolling set the carets going, and they come to rest again.
//
// Under a finger, and on a computer too slow for it, it is behind the top of the
// page only. A phone scrolls without asking a script, so what is drawn here as
// the page moves would come after it, and shake.
//
// Around the portrait it has a second thing to do. As the page opens its lines
// rush into the picture from both sides and are the picture (ui/rush.ts), and
// then it writes on. After that the lines beside it are read into it word by
// word: what he is set in is what the page behind him says.

const OPENING = 0.8; // seconds until it is all there
const RUN = 2.2; // seconds the opening keeps the carets going
const TRAIL = 12; // pushes of the pointer that count at once
const EASE = 1.8; // seconds for a push to wear off
const COLUMN = 84; // characters to a column of the listing
const TOP = 16; // pixels from the top of the page at which it is still there
const MAP = 16; // CSS pixels to a cell of the map of what is written

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;

// This is the code that draws what you are looking at.
uniform sampler2D written; // where the page has something to say
uniform sampler2D code;    // this text, a character to a texel
uniform sampler2D glyphs;
uniform vec2 size;
uniform vec2 cell;
uniform float ratio;
uniform float time;
uniform float scroll;
uniform float there;       // it comes up with the page
uniform float turn;
uniform int pushed;
uniform vec4 pushes[12];   // where the pointer was, how far it went
uniform vec4 ring;         // a press: where, how wide, how strong
uniform vec3 ground[2];    // the page's colour here and in the next part
uniform float change;      // how far it is from one to the other
uniform vec2 origin;       // where the change spreads from
uniform vec4 face;         // the portrait: its middle, half its width and height
uniform float fed;         // how fast the lines beside it are read into it
uniform float rush;        // seconds since they set out to become it
uniform vec2 rushed;       // how far they come, and when all of it is there
uniform vec3 plain;
uniform vec3 bright;
out vec4 colour;

float hash(vec3 p) {
  uvec3 q = uvec3(ivec3(p)) * uvec3(1597334677u, 3812015801u, 2798796415u);
  uint n = (q.x ^ q.y ^ q.z) * 1597334677u;
  n = (n ^ (n >> 15)) * 2654435769u;
  return float(n ^ (n >> 13)) / 4294967295.0;
}

${COMING}

float cloud(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float top = mix(hash(vec3(i, 1.0)), hash(vec3(i + vec2(1, 0), 1.0)), f.x);
  float low = mix(hash(vec3(i + vec2(0, 1), 1.0)), hash(vec3(i + 1.0, 1.0)), f.x);
  return mix(top, low, f.y);
}

void main() {
  vec2 at = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
  vec2 on = (at + vec2(0.0, scroll)) / cell;
  vec2 spot = floor(on);
  vec2 middle = (spot + 0.5) * cell - vec2(0.0, scroll);

  // The ground changes one character at a time, the nearest first.
  float order = 0.6 * length(middle - origin) / length(size)
              + 0.4 * hash(vec3(spot, 30.0));
  vec3 under = ground[order < change * 1.001 ? 1 : 0];
  float front = change > 0.0 ? exp(-abs(order - change) * 45.0) : 0.0;

  // Where the page says something, the code stays out of the way.
  float clear = 1.0 - texture(written, middle / size).r;
  if (clear <= 0.0) {
    colour = vec4(under, 1.0);
    return;
  }

  // The pointer drags the characters along and lights them.
  vec2 pull = vec2(0.0);
  float heat = front * 0.6;
  for (int i = 0; i < pushed; i++) {
    vec2 away = middle - pushes[i].xy;
    float near = exp(-dot(away, away) / 9000.0);
    pull += pushes[i].zw * near;
    heat += length(pushes[i].zw) * near / 60.0;
  }

  // A press sends a ripple through them.
  vec2 out_ = middle - ring.xy;
  float wave = ring.w * exp(-pow((length(out_) - ring.z) / 46.0, 2.0));
  pull += normalize(out_) * wave * 60.0;
  heat = min(1.0, heat + wave);

  // Every line has a caret of its own, and a pause before the next pass.
  float line = spot.y;
  float pace = mix(16.0, 52.0, hash(vec3(line, 2.0, 0.0)));
  float gap = mix(70.0, 190.0, hash(vec3(line, 3.0, 0.0)));
  float run = (time * pace - spot.x) / gap + hash(vec3(line, 4.0, 0.0)) * 40.0;
  float behind = fract(run) * gap;
  float pass = floor(run);
  float awake = step(0.42, hash(vec3(line, pass, 5.0)));
  float light = awake * exp(-behind / mix(16.0, 58.0, hash(vec3(line, pass, 6.0))));
  float caret = awake * step(behind, 1.0);
  light *= 0.35 + 0.65 * cloud(middle / 260.0 + 7.0);
  light = max(light, heat * 0.95);

  // Beside the portrait the words of a line run towards it, and in.
  float ran = 0.0, fast = 0.0;
  if (face.z > 0.0) {
    vec2 off = middle - face.xy;

    // First all of them at once, and what they were is gone from here.
    float away = far(line, rush);
    float reach = away * rushed.x * face.z * 2.0;
    if (abs(off.x) < face.z && abs(off.y) < face.w) {
      light *= max(smoothstep(0.9, 1.0, away), smoothstep(0.0, 1.0, rush - rushed.y));
    } else if (away < 1.0 && abs(off.x) > reach) {
      float moved = sign(off.x) * floor(reach / cell.x);
      float word = floor((spot.x - moved) / 7.0 + hash(vec3(line, 12.0, 0.0)));
      fast = smoothstep(0.0, 0.04, away) * step(0.2, hash(vec3(line, word, 13.0)));
      ran = moved * step(light, fast);
      light = max(light, fast);
    }

    float shift = -sign(off.x) * floor(time * mix(14.0, 34.0, hash(vec3(line, 9.0, 0.0))));
    float word = floor((spot.x - shift) / 9.0 + hash(vec3(line, 10.0, 0.0)));
    float read = fed * smoothstep(1.2, 0.8, abs(off.y) / face.w)
               * exp(-max(0.0, abs(off.x) / face.z - 0.7) / 0.9)
               * step(0.52, hash(vec3(line, word, 11.0)));
    if (read > light) {
      light = read;
      ran = shift;
    }
  }

  // Which character of this text stands here.
  vec2 from = spot - round(pull / cell) - vec2(ran, 0.0);
  float column = floor(from.x / COLUMN.0);
  vec2 lines = vec2(textureSize(code, 0));
  float row = mod(from.y + floor(hash(vec3(column, 8.0, 0.0)) * lines.y), lines.y);
  vec2 mark = texelFetch(code, ivec2(mod(from.x, lines.x), row), 0).rg;

  // What is stirred is lost for a moment.
  bool lost = heat > 0.25 + hash(vec3(spot, 22.0));
  float letter = lost ? floor(1.0 + hash(vec3(spot, 60.0 + turn)) * 93.0) : mark.r * 255.0;

  // Draw it.
  vec2 inside = fract(on);
  vec2 sheet = (vec2(mod(letter, 16.0), floor(letter / 16.0)) + inside) / vec2(16.0, 6.0);
  float ink = texture(glyphs, sheet).r;
  float strong = max(mark.g * 0.6, smoothstep(0.55, 1.0, light));
  vec3 tint = mix(plain, bright, strong);
  // Faint: it is the ground, and what the page says stands in front of it.
  float show = ink * light * mix(mix(0.4, 0.55, heat), 0.9, fast);
  float block = caret * step(0.12, inside.y) * step(inside.y, 0.92);
  show = max(show, block * 0.3) * there;
  tint = mix(tint, bright, block);
  colour = vec4(mix(under, tint, clamp(show * clear, 0.0, 1.0)), 1.0);
}`.replace("COLUMN.0", `${COLUMN}.0`);

// The shader's text as a texture: which character, and whether it is one of
// the language's own words, which an editor would colour.
const OWN = /\b(?:precision|highp|uniform|sampler2D|float|int|uint|uvec3|ivec[23]|vec[234]|bool|void|out|return|for)\b|#\S+/g;

function listing(said: string[] = []) {
  // What the visitor writes takes two lines of every three.
  const lines = FRAGMENT.split("\n").map((line, y) => (said.length && y % 3 ? said[(y - (y % 3)) % said.length] || line : line));
  const data = new Uint8Array(COLUMN * lines.length * 2);
  lines.forEach((line, y) => {
    const own = [...line.matchAll(OWN)];
    const comment = line.indexOf("//");
    for (let x = 0; x < Math.min(line.length, COLUMN - 4); x++) {
      const i = (y * COLUMN + x) * 2;
      data[i] = line.charCodeAt(x) - 32;
      const inOwn = own.some((word) => x >= word.index && x < word.index + word[0].length);
      data[i + 1] = inOwn && (comment < 0 || x < comment) ? 255 : 0;
    }
  });
  return { data, rows: lines.length };
}

type Written = { element: Element; text?: Range; photo?: HTMLImageElement };

// Everything the flow keeps clear of: each run of text, as wide as its longest
// line, and each picture, field and scene as a box. A line that is written letter
// by letter is one run.
const BOXES = ".plate, .screenshot, .demo, .diagram__scroll, input, textarea, .button, .portrait img, .paper, .label, .layer, .wall > canvas, .dock > .glass";

function writtenOn(page: HTMLElement): Written[] {
  const found: Written[] = [...page.querySelectorAll(BOXES)].map((element) =>
    element instanceof HTMLImageElement && element.closest(".portrait") ? { element, photo: element } : { element }
  );
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent!.trim() || node.parentElement!.closest(`${BOXES}, .dock, .visually-hidden, .skip-link, .honeypot`)) continue;
    const line = node.parentElement!.closest(".line__text");
    if (line && found.at(-1)?.element === line) continue;
    const element = line ?? node.parentElement!;
    const text = document.createRange();
    if (line) text.selectNodeContents(line);
    else text.selectNode(node);
    found.push({ element, text });
  }
  return found;
}

export function flow(canvas: HTMLCanvasElement, animate: boolean) {
  // A computer without a graphics card would spend the visitor's time on this,
  // so there the page keeps its plain colour.
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, failIfMajorPerformanceCaveat: true });
  const program = gl && !inSoftware(gl) && programOf(gl, FRAGMENT);
  if (!gl || !program) return;
  // It is black until it is drawn, and when the graphics card is taken from it.
  canvas.addEventListener("webglcontextlost", () => canvas.removeAttribute("data-live"), { once: true });
  const at = placesOf(gl, program, [
    "size",
    "cell",
    "ratio",
    "time",
    "scroll",
    "there",
    "turn",
    "pushed",
    "pushes",
    "ring",
    "ground",
    "change",
    "origin",
    "face",
    "fed",
    "rush",
    "rushed",
    "plain",
    "bright",
  ]);
  const [WRITTEN, CODE, GLYPHS] = [0, 1, 2];
  for (const [unit, name] of ["written", "code", "glyphs"].entries()) {
    const filter = unit === CODE ? gl.NEAREST : gl.LINEAR;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
  }
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const type = (said?: string[]) => {
    const { data, rows } = listing(said);
    gl.activeTexture(gl.TEXTURE0 + CODE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, COLUMN, rows, 0, gl.RG, gl.UNSIGNED_BYTE, data);
  };
  type();

  let width = 0;
  let height = 0;
  let finest = 2;
  let calm = byFinger(); // it is at the top of the page only
  let away = false; // and the page is not at its top
  let frame = 0;
  let last = 0;
  let slow = 0;
  let clock = animate ? 0 : Infinity; // seconds since the opening began
  let time = 11;
  let speed = 0;
  let until = 0; // when the carets start to slow down
  let scrolled = scrollY;
  let remap = true;
  let empty = false; // the portrait's place, when it was last looked at
  const pushes: { x: number; y: number; dx: number; dy: number; since: number }[] = [];
  let press: { x: number; y: number; since: number } | null = null;
  let from: { x: number; y: number } | null = null;

  // ----- What is written, and where -----
  const shown = new Set<Written>();
  const byElement = new Map<Element, Written[]>();
  const inView = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) for (const written of byElement.get(target) ?? []) shown[isIntersecting ? "add" : "delete"](written);
    touch();
  });
  function collect() {
    inView.disconnect();
    shown.clear();
    byElement.clear();
    for (const written of writtenOn(document.body)) byElement.set(written.element, [...(byElement.get(written.element) ?? []), written]);
    for (const element of byElement.keys()) inView.observe(element);
  }
  let outline: { cols: number; rows: number; alpha: Uint8ClampedArray } | null = null;
  function outlineOf(photo: HTMLImageElement) {
    if (outline || !photo.complete || !photo.naturalWidth) return outline;
    const small = document.createElement("canvas");
    const cols = (small.width = 48);
    const rows = (small.height = Math.round((48 * photo.naturalHeight) / photo.naturalWidth));
    const pen = small.getContext("2d", { willReadFrequently: true })!;
    pen.drawImage(photo, 0, 0, cols, rows);
    return (outline = { cols, rows, alpha: pen.getImageData(0, 0, cols, rows).data });
  }

  // Full on the box and just round it, then fading out.
  function map() {
    let face = [0, 0, 0, 0];
    empty = rush.bare && rush.at < THERE;
    const cols = Math.ceil(width / MAP);
    const rows = Math.ceil(height / MAP);
    const on = new Uint8ClampedArray(cols * rows);
    const fill = (box: DOMRect, room: number, fade: number, cut?: ReturnType<typeof outlineOf>) => {
      if (box.width < 3 || box.height < 3) return;
      const reach = room + fade;
      const [left, right] = [Math.max(0, Math.floor((box.left - reach) / MAP)), Math.min(cols, Math.ceil((box.right + reach) / MAP))];
      const [top, bottom] = [Math.max(0, Math.floor((box.top - reach) / MAP)), Math.min(rows, Math.ceil((box.bottom + reach) / MAP))];
      for (let row = top; row < bottom; row++) {
        const y = (row + 0.5) * MAP;
        const down = Math.max(box.top - y, 0, y - box.bottom);
        const v = cut ? Math.floor(((y - box.top) / box.height) * cut.rows) : 0;
        for (let col = left, at = row * cols + left; col < right; col++, at++) {
          if (on[at] === 255) continue;
          const x = (col + 0.5) * MAP;
          let value = 0;
          if (cut) {
            const u = Math.floor(((x - box.left) / box.width) * cut.cols);
            if (u >= 0 && v >= 0 && u < cut.cols && v < cut.rows) value = cut.alpha[(v * cut.cols + u) * 4 + 3]!;
          } else {
            const across = Math.max(box.left - x, 0, x - box.right);
            value = 255 * (1 - (Math.sqrt(across * across + down * down) - room) / fade);
          }
          if (value > on[at]!) on[at] = value;
        }
      }
    };
    for (const { element, text, photo } of shown) {
      if (photo) {
        const box = element.getBoundingClientRect();
        if (!empty) fill(box, 0, box.width * 0.2, outlineOf(photo));
        face = [box.left + box.width / 2, box.top + box.height / 2, box.width / 2, box.height / 2];
      } else if (text) fill(text.getBoundingClientRect(), 24, 64);
      else fill(element.getBoundingClientRect(), 20, 48);
    }
    gl!.uniform4fv(at.face, face);
    gl!.activeTexture(gl!.TEXTURE0 + WRITTEN!);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.R8, cols, rows, 0, gl!.RED, gl!.UNSIGNED_BYTE, new Uint8Array(on.buffer));
  }

  // ----- The canvas -----
  function layout() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, finest, Math.sqrt(5_000_000 / Math.max(1, width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.uniform2f(at.size, width, height);
    gl!.uniform1f(at.ratio, ratio);
    // The size the scenes and captions have, so all the code on a page matches.
    const { fontSize, fontFamily } = getComputedStyle(canvas);
    const letter = parseFloat(fontSize);
    gl!.uniform2f(at.cell, letter * 0.602, letter * 1.35);
    gl!.activeTexture(gl!.TEXTURE0 + GLYPHS!);
    gl!.texImage2D(
      gl!.TEXTURE_2D,
      0,
      gl!.RGBA,
      gl!.RGBA,
      gl!.UNSIGNED_BYTE,
      glyphSheet(letter * 0.602 * ratio, letter * 1.35 * ratio, `500 ${letter * ratio}px ${fontFamily}`)
    );
  }
  let drawnIn: string | undefined;
  function theme() {
    drawnIn = document.documentElement.dataset.theme;
    gl!.uniform3f(at.plain, ...colourOf(canvas, "--color-flow"));
    gl!.uniform3f(at.bright, ...colourOf(canvas, "--color-accent"));
  }

  function draw(now: number) {
    frame = 0;
    if (gl!.isContextLost()) return;
    const passed = last ? (now - last) / 1000 : 0.016;
    // On a slow computer it takes larger steps, not longer.
    const seconds = Math.min(0.5, passed);
    last = now;
    clock += seconds;

    // Too much for this machine: draw it coarser, then only where nothing scrolls.
    slow = passed > 0.034 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 8) {
      slow = 0;
      if (finest > 1) {
        finest = 1;
        layout();
      } else {
        calm = true;
        if (part()) return;
      }
    }

    const going = animate && (clock < RUN || now < until);
    speed += ((going ? 1 : 0) - speed) * (1 - Math.exp(-seconds * (going ? 5 : 1.7)));
    if (!going && speed < 0.012) speed = 0;
    time += seconds * speed;

    if (remap || (empty && rush.at >= THERE)) {
      map();
      remap = false;
    }

    while (pushes.length && now - pushes[0]!.since > EASE * 1000) pushes.shift();
    const drags = new Float32Array(TRAIL * 4);
    pushes.forEach(({ x, y, dx, dy, since }, i) => {
      const age = Math.max(0, now - since) / 1000 / EASE;
      const pull = Math.min(1, age * 14) * (1 - age) ** 2;
      drags.set([x, y, dx * pull, dy * pull], i * 4);
    });
    const age = press ? Math.max(0, now - press.since) / 1000 : 2;
    if (age >= 1.6) press = null;

    const opened = Math.min(1, clock / OPENING);
    gl!.uniform1f(at.time, time);
    // Slower than the page, so it lies behind it.
    gl!.uniform1f(at.scroll, animate ? scrolled * 0.6 : scrolled);
    gl!.uniform1f(at.there, smooth(opened));
    gl!.uniform3fv(at.ground, [...ground.from, ...ground.to]);
    gl!.uniform1f(at.change, ground.part);
    // Without a pointer, from below, where the next part comes from.
    gl!.uniform2f(at.origin, from?.x ?? width / 2, from?.y ?? height);
    gl!.uniform1f(at.fed, speed * opened);
    gl!.uniform1f(at.rush, Math.min(60, rush.at));
    gl!.uniform1f(at.turn, Math.floor(time * 11) % 997);
    gl!.uniform1i(at.pushed, pushes.length);
    gl!.uniform4fv(at.pushes, drags);
    gl!.uniform4f(at.ring, press?.x ?? 0, press?.y ?? 0, age * 520, press ? Math.min(1, age * 10) * (1 - age / 1.6) ** 2 : 0);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    if (!("live" in canvas.dataset)) canvas.dataset.live = "";

    const rushes = rush.at >= 0 && rush.at < THERE + 1;
    if (going || speed > 0 || pushes.length || press || rushes) wake();
    else last = 0;
  }

  // Whether the page has left what is behind its top.
  const part = () => {
    const left = calm && scrollY > TOP;
    if (left === away) return away;
    away = left;
    canvas.toggleAttribute("data-away", away);
    if (away) {
      cancelAnimationFrame(frame);
      frame = last = 0;
      inView.disconnect();
    } else {
      collect();
      recolour();
      touch();
    }
    return away;
  };
  const wake = () => {
    if (!away && !gl!.isContextLost()) frame ||= requestAnimationFrame(draw);
  };
  const touch = () => {
    remap = true;
    wake();
  };
  const run = (seconds: number) => {
    until = Math.max(until, performance.now() + seconds * 1000);
    wake();
  };

  const point = ({ clientX: x, clientY: y, pointerType }: PointerEvent) => {
    if (pointerType === "touch") return;
    if (!from) from = { x, y };
    const [dx, dy] = [x - from.x, y - from.y];
    const far = Math.hypot(dx, dy);
    if (far < 26) return;
    from = { x, y };
    if (pushes.length === TRAIL) pushes.shift();
    const much = Math.min(1, 90 / far) * 1.1;
    pushes.push({ x, y, dx: dx * much, dy: dy * much, since: performance.now() });
    run(0.5);
  };
  const pressed = ({ clientX: x, clientY: y }: PointerEvent) => {
    press = { x, y, since: performance.now() };
    run(0.6);
  };
  const scrolling = () => {
    if (part()) return;
    scrolled = scrollY;
    touch();
    if (animate) run(0.5);
  };
  // What is typed into the contact form is typed behind the page too, in the
  // same hand. It is drawn here and goes nowhere.
  const typing = ({ type: what, target }: Event) => {
    const form = target instanceof HTMLFormElement ? target : (target as HTMLInputElement).form;
    if (!form) return;
    const written = (name: string, length: number) =>
      what === "reset"
        ? ""
        : ((form.elements.namedItem(name) as HTMLInputElement | null)?.value ?? "")
            .normalize("NFD")
            .replace(/[^ -~]+/g, (gap) => (/\s/.test(gap) ? " " : ""))
            .slice(-length);
    const [name, message] = [written("name", 40), written("message", 56)];
    type([name && `const you = "${name}";`, message && `you.said("${message}");`].filter(Boolean));
    if (animate) run(1.2);
    else wake();
  };
  const rushing = () => {
    touch();
    if (animate) run(THERE + 0.6);
  };
  // Told of every step from one ground to the next, not only of a new theme.
  const recolour = () => {
    if (document.documentElement.dataset.theme !== drawnIn) theme();
    wake();
  };

  const resized = new ResizeObserver(() => {
    layout();
    touch();
  });
  const grown = new ResizeObserver(touch);
  // A scene rewrites itself as it plays, inside a box that stays the same.
  const changed = new MutationObserver((records) => {
    if (away) return;
    const others = records.filter(({ target }) => !target.parentElement?.closest(".plate"));
    if (others.some(({ type }) => type === "childList")) collect();
    else if (others.length) touch();
  });

  theme();
  gl.uniform2f(at.rushed, REACH, THERE);
  layout();
  if (!part()) collect();
  resized.observe(canvas);
  grown.observe(document.body);
  changed.observe(document.getElementById("main")!, { childList: true, characterData: true, subtree: true });
  addEventListener("scroll", scrolling, { passive: true });
  addEventListener("turned", recolour);
  addEventListener("rushes", rushing);
  addEventListener("input", typing);
  addEventListener("reset", typing);
  if (animate) {
    addEventListener("pointermove", point, { passive: true });
    addEventListener("pointerdown", pressed, { passive: true });
  }
  wake();

  return () => {
    cancelAnimationFrame(frame);
    inView.disconnect();
    resized.disconnect();
    grown.disconnect();
    changed.disconnect();
    removeEventListener("scroll", scrolling);
    removeEventListener("turned", recolour);
    removeEventListener("rushes", rushing);
    removeEventListener("input", typing);
    removeEventListener("reset", typing);
    removeEventListener("pointermove", point);
    removeEventListener("pointerdown", pressed);
  };
}
