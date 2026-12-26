// Draws a demo film frame by frame. The page that runs it hands it the film's
// plan (films.js), the pictures and a canvas, and asks for the moment it wants.

export const W = 1920;
export const H = 1080;
const PANE = { x: 60, y: 48, w: 1800, h: 800, r: 30 };
const RATIO = PANE.w / PANE.h;
const MARKED = 1.3; // times as fast as it was: from here on the film says so
const ARROW = [
  [0, 0],
  [0, 19],
  [4.6, 15.2],
  [7.8, 22.4],
  [11.2, 20.9],
  [8, 13.9],
  [14, 13.9],
];

// The dark theme of the site (src/styles/tokens.css).
const INK = "#0e0a0c";
const GLOW = "#36081e";
const TEXT = "#f8edf1";
const SOFT = "#c9bfc3";
const CORAL = "#ff9f80";
const VIVID = "#ff6f4d";
const ON = "#1b0b10";
const LINE = "rgb(248 237 241 / 0.18)";

const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
const mix = (a, b, t) => a + (b - a) * t;
const part = (t, from, length) => clamp((t - from) / length);
const out = (t) => 1 - (1 - t) ** 4;
const both = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
const font = (size, weight) => `${weight} ${size}px Hanken`;

export function painter(canvas, { film, words, clip, take, frameAt, icons }) {
  const c = canvas.getContext("2d", { alpha: false });
  c.imageSmoothingQuality = "high";

  const round = (x, y, w, h, r) => {
    c.beginPath();
    c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  };
  const measure = (text, size, weight) => {
    c.font = font(size, weight);
    return c.measureText(text).width;
  };
  // The largest size, up to the one asked for, at which the words fit.
  const fit = (text, size, weight, width) => Math.min(size, Math.floor((size * width) / measure(text, size, weight)));
  const write = (text, x, y, size, weight, colour, align = "left") => {
    c.font = font(size, weight);
    c.fillStyle = colour;
    c.textAlign = align;
    c.textBaseline = "alphabetic";
    c.letterSpacing = size > 90 ? `${-size * 0.025}px` : "0px";
    c.fillText(text, x, y);
    const width = c.measureText(text).width;
    c.letterSpacing = "0px";
    return width;
  };
  const wrap = (text, size, weight, width) => {
    const lines = [""];
    for (const word of text.split(" ")) {
      const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
      if (measure(longer, size, weight) <= width) lines[lines.length - 1] = longer;
      else lines.push(word);
    }
    return lines;
  };
  // As narrow as the same number of lines allows, so that none is left with a word.
  const balance = (text, size, weight, width) => {
    const count = wrap(text, size, weight, width).length;
    let narrow = width;
    while (narrow > width * 0.4 && wrap(text, size, weight, narrow - 20).length === count) narrow -= 20;
    return wrap(text, size, weight, narrow);
  };

  const ground = () => {
    c.fillStyle = INK;
    c.fillRect(0, 0, W, H);
    const glow = c.createRadialGradient(W * 0.12, H * 1.05, 0, W * 0.12, H * 1.05, W * 0.75);
    glow.addColorStop(0, GLOW);
    glow.addColorStop(1, "rgb(54 8 30 / 0)");
    c.fillStyle = glow;
    c.fillRect(0, 0, W, H);
  };

  // --- The opening: the plaster figure, and the name written beside it. ---
  const OPEN = film.open.length;
  const SWELL = 0.55;
  const title = (() => {
    const lines = words.title;
    const size = Math.min(...lines.map((line) => fit(line, film.open.size ?? 150, 850, film.open.width ?? 860)));
    return { lines, size, letters: lines.join("").length };
  })();
  const caretAfterTitle = (written) => {
    let left = written;
    const top = H - 110 - (title.lines.length - 1) * title.size * 0.98;
    for (let i = 0; i < title.lines.length; i++) {
      const line = title.lines[i];
      if (left <= line.length || i === title.lines.length - 1) {
        c.letterSpacing = `${-title.size * 0.025}px`;
        const x = 110 + measure(line.slice(0, left), title.size, 850) + title.size * 0.08;
        c.letterSpacing = "0px";
        return { x, y: top + i * title.size * 0.98 - title.size * 0.74, w: title.size * 0.13, h: title.size * 0.84 };
      }
      left -= line.length;
    }
  };
  const opening = (t) => {
    c.fillStyle = INK;
    c.fillRect(0, 0, W, H);
    const picture = clip(t);
    if (picture) {
      const shift = (film.open.shift ?? 0) * W;
      c.drawImage(picture, shift, 0, W, H);
      // The figure stands on the film's own ground: its left side fades there.
      const fade = c.createLinearGradient(shift, 0, shift + W * 0.3, 0);
      fade.addColorStop(0, INK);
      fade.addColorStop(1, "rgb(14 10 12 / 0)");
      c.fillStyle = fade;
      c.fillRect(0, 0, shift + W * 0.3, H);
      const low = c.createRadialGradient(0, H, 0, 0, H, W * 0.7);
      low.addColorStop(0, "rgb(54 8 30 / 0.9)");
      low.addColorStop(1, "rgb(54 8 30 / 0)");
      c.fillStyle = low;
      c.fillRect(0, 0, W, H);
    }
    const written = Math.floor(part(t, 0.25, title.letters * 0.045) * title.letters);
    let left = written;
    const top = H - 110 - (title.lines.length - 1) * title.size * 0.98;
    c.globalAlpha = out(part(t, 0.05, 0.4));
    write(words.how, 114, top - title.size * 0.98, 56, 600, CORAL);
    c.globalAlpha = 1;
    title.lines.forEach((line, i) => {
      write(line.slice(0, Math.max(0, left)), 110, top + i * title.size * 0.98, title.size, 850, TEXT);
      left -= line.length;
    });
    const caret = caretAfterTitle(written);
    if (written < title.letters || t % 1 < 0.6 || t > OPEN - 0.3) {
      round(caret.x, caret.y, caret.w, caret.h, 6);
      c.fillStyle = VIVID;
      c.fill();
    }
  };
  // The caret swells into the window the program is shown in.
  const swelling = (t) => {
    const from = caretAfterTitle(title.letters);
    const k = both(clamp(t / SWELL));
    ground();
    round(mix(from.x, PANE.x, k), mix(from.y, PANE.y, k), mix(from.w, PANE.w, k), mix(from.h, PANE.h, k), mix(6, PANE.r, k));
    c.fillStyle = VIVID;
    c.fill();
  };

  // --- The use of the program, one shot after another. ---
  let at = OPEN + SWELL;
  const shots = film.shots.map((shot) => {
    const speed = shot.speed ?? 1;
    const length = (shot.to - shot.from) / speed + (shot.hold ?? 0);
    const entry = { ...shot, speed, start: at, length };
    at += length;
    return entry;
  });
  const steps = [];
  for (const shot of shots) if (shot.step !== undefined && !steps.some((step) => step.step === shot.step)) steps.push({ step: shot.step, start: shot.start });
  const USED = at;
  const SPECS = 6.6;
  const length = USED + SPECS;

  const camera = (index, t) => {
    const shot = shots[index];
    // After a cut the picture is another one: there is nothing to travel from.
    const before = (!shot.cut && shots[index - 1]?.view) || shot.view;
    const k = both(clamp((t - shot.start) / Math.min(0.9, shot.length * 0.9)));
    const [x, y, w] = shot.view.map((value, i) => mix(before[i], value, k));
    return { x, y, w, h: w / RATIO, zoom: PANE.w / w };
  };
  const sourceTime = (shot, t) => Math.min(shot.to, shot.from + (t - shot.start) * shot.speed);

  const pointer = (view, time) => {
    if (!take.path?.length) return;
    let spot = take.path[0];
    let press = -10;
    for (const step of take.path) {
      if (step[0] > time * 1000) break;
      spot = step;
      if (step[3]) press = step[0] / 1000;
    }
    const x = PANE.x + (spot[1] - view.x) * view.zoom;
    const y = PANE.y + (spot[2] - view.y) * view.zoom;
    const since = time - press;
    if (since < 0.5) {
      c.beginPath();
      c.arc(x, y, 14 + out(since / 0.5) * 60, 0, Math.PI * 2);
      c.strokeStyle = VIVID;
      c.globalAlpha = 1 - since / 0.5;
      c.lineWidth = 8;
      c.stroke();
      c.globalAlpha = 1;
    }
    c.save();
    c.translate(x, y);
    const squeeze = since < 0.18 ? 0.86 : 1;
    c.scale(2.5 * squeeze, 2.5 * squeeze);
    c.beginPath();
    for (const [px, py] of ARROW) c.lineTo(px, py);
    c.closePath();
    c.lineJoin = "round";
    c.strokeStyle = TEXT;
    c.lineWidth = 3.4;
    c.stroke();
    c.fillStyle = VIVID;
    c.fill();
    c.restore();
  };

  const ring = (view, [x, y, w, h], t) => {
    const k = both(part(t, 0.55, 0.6));
    if (!k) return;
    const px = PANE.x + (x - view.x) * view.zoom;
    const py = PANE.y + (y - view.y) * view.zoom;
    const pw = w * view.zoom;
    const ph = h * view.zoom;
    c.save();
    c.beginPath();
    c.rect(PANE.x, PANE.y, PANE.w, PANE.h);
    c.roundRect(px, py, pw, ph, 20);
    c.fillStyle = `rgb(14 10 12 / ${0.5 * k})`;
    c.fill("evenodd");
    const around = 2 * (pw + ph);
    round(px, py, pw, ph, 20);
    c.setLineDash([around * k, around]);
    c.lineWidth = 8;
    c.strokeStyle = VIVID;
    c.stroke();
    c.restore();
  };

  // What is being done, in words large enough for a phone.
  const caption = (t) => {
    const index = steps.findLastIndex((step) => step.start <= t);
    if (index < 0) return;
    const { step, start } = steps[index];
    const since = t - start;
    const middle = (PANE.y + PANE.h + H) / 2;
    const old = index > 0 ? words.steps[steps[index - 1].step] : "";
    const text = words.steps[step];
    const erase = index > 0 ? 0.16 : 0;
    const box = 96;

    round(PANE.x, middle - box / 2, box, box, 16);
    c.fillStyle = CORAL;
    c.fill();
    c.save();
    c.clip();
    const roll = index > 0 ? out(part(since, 0, 0.35)) : 1;
    c.textBaseline = "alphabetic";
    if (roll < 1) write(String(index), PANE.x + box / 2, middle + 24 - roll * box, 68, 850, ON, "center");
    write(String(index + 1), PANE.x + box / 2, middle + 24 + (1 - roll) * box, 68, 850, ON, "center");
    c.restore();

    const room = PANE.w - box - 36 - steps.length * 34 - 60;
    const shown = since < erase ? old : text;
    const size = fit(shown, 82, 700, room);
    const letters = since < erase ? Math.round(old.length * (1 - since / erase)) : Math.floor(part(since, erase, text.length * 0.02) * text.length);
    const x = PANE.x + box + 36;
    const width = write(shown.slice(0, letters), x, middle + size * 0.33, size, 700, TEXT);
    if (letters < shown.length || since % 1 < 0.6) {
      round(x + width + 10, middle - size * 0.44, size * 0.13, size * 0.86, 5);
      c.fillStyle = VIVID;
      c.fill();
    }
    steps.forEach((_, i) => {
      round(PANE.x + PANE.w - (steps.length - i) * 34 + 10, middle - 12, 24, 24, 6);
      c.fillStyle = i <= index ? CORAL : "rgb(248 237 241 / 0.22)";
      c.fill();
    });
  };

  const chip = (text, right = true) => {
    const size = 46;
    const width = measure(text, size, 700) + 56;
    const x = right ? PANE.x + PANE.w - width - 24 : PANE.x + 24;
    round(x, PANE.y + 24, width, 78, 16);
    c.fillStyle = INK;
    c.fill();
    write(text, x + 28, PANE.y + 24 + 55, size, 700, CORAL);
  };

  const using = (t) => {
    const index = Math.max(
      0,
      shots.findLastIndex((shot) => shot.start <= t)
    );
    const shot = shots[index];
    const view = camera(index, t);
    const time = sourceTime(shot, t);
    c.save();
    round(PANE.x, PANE.y, PANE.w, PANE.h, PANE.r);
    c.clip();
    if (film.scene) film.scene(tools, { t: t - shots[0].start, words, shots: shots.map((s) => ({ ...s, start: s.start - shots[0].start })), index });
    else {
      const show = (when, frame) => {
        const picture = frameAt(when);
        const k = picture.width / take.width;
        c.drawImage(picture, frame.x * k, frame.y * k, frame.w * k, frame.h * k, PANE.x, PANE.y, PANE.w, PANE.h);
      };
      const since = t - shot.start;
      show(time, view);
      if (shot.cut && since < 0.3) {
        c.globalAlpha = 1 - since / 0.3;
        const old = shots[index - 1];
        show(old.to, { x: old.view[0], y: old.view[1], w: old.view[2], h: old.view[2] / RATIO });
        c.globalAlpha = 1;
      }
      if (shot.ring) ring(view, shot.ring, since);
      pointer(view, time);
    }
    if (shot.speed >= MARKED) chip(words.faster(shot.speed));
    if (shot.chip) chip(words[shot.chip]);
    c.restore();
    round(PANE.x, PANE.y, PANE.w, PANE.h, PANE.r);
    c.lineWidth = 2;
    c.strokeStyle = LINE;
    c.stroke();
  };

  // --- What it is made of, and what it cannot claim. ---
  const last = new OffscreenCanvas(W, H);
  const specs = (t) => {
    ground();
    if (t < 0.3) {
      c.globalAlpha = 1 - t / 0.3;
      c.drawImage(last, 0, 0);
      c.globalAlpha = 1;
    }
    const rows = words.specs;
    const top = 92;
    const tall = 236;
    const figure = Math.max(...rows.map(([big]) => measure(big, 132, 850)));
    const column = Math.min(620, figure + 70);
    rows.forEach(([big, small], i) => {
      const k = out(part(t, 0.15 + i * 0.75, 0.5));
      if (!k) return;
      const y = top + i * tall;
      c.globalAlpha = k;
      if (i) {
        c.fillStyle = LINE;
        c.fillRect(PANE.x, y - 14, PANE.w * k, 2);
      }
      const size = fit(big, 132, 850, 560);
      write(big, PANE.x + (1 - k) * -40, y + 142, size, 850, CORAL);
      const lines = balance(small, 60, 600, PANE.w - column);
      lines.forEach((line, n) => write(line, PANE.x + column, y + 142 - 24 + (n - (lines.length - 1) / 2) * 72 + 6, 60, 600, TEXT));
      c.globalAlpha = 1;
    });
    const k = out(part(t, 0.15 + rows.length * 0.75, 0.6));
    if (!k) return;
    c.globalAlpha = k;
    let size = 54;
    const stack = words.stack;
    const gap = 26;
    const total = (s) => stack.reduce((sum, name) => sum + measure(name, s, 650) + 56 + gap, -gap);
    while (total(size) > PANE.w && size > 30) size -= 1;
    let x = PANE.x;
    const y = H - 188;
    for (const name of stack) {
      const width = measure(name, size, 650) + 56;
      round(x, y, width, 104, 18);
      c.lineWidth = 3;
      c.strokeStyle = "rgb(255 159 128 / 0.55)";
      c.stroke();
      write(name, x + 28, y + 52 + size * 0.34, size, 650, SOFT);
      x += width + gap;
    }
    c.globalAlpha = 1;
  };

  const tools = { c, write, measure, wrap, fit, round, part, out, both, mix, clamp, icons, PANE, colours: { INK, GLOW, TEXT, SOFT, CORAL, VIVID, ON, LINE } };

  return {
    length,
    marks: { open: OPEN, used: USED, steps },
    // The moments of the recording a frame needs, for the page to fetch first.
    needs(t) {
      if (film.scene || t >= USED) return [];
      const index = Math.max(
        0,
        shots.findLastIndex((shot) => shot.start <= t)
      );
      const shot = shots[index];
      return [sourceTime(shot, Math.max(t, shot.start)), ...(shot.cut ? [shots[index - 1].to] : [])];
    },
    paint(t) {
      c.globalAlpha = 1;
      if (t < OPEN) return opening(t);
      if (t < OPEN + SWELL) return swelling(t - OPEN);
      if (t < USED) {
        ground();
        using(t);
        // The window arrives in the caret's colour and clears.
        const veil = 1 - part(t, OPEN + SWELL, 0.35);
        if (veil > 0) {
          c.globalAlpha = veil;
          round(PANE.x, PANE.y, PANE.w, PANE.h, PANE.r);
          c.fillStyle = VIVID;
          c.fill();
          c.globalAlpha = 1;
        }
        caption(t);
        // Kept, so that the last page can come in over it.
        if (t > USED - 0.1) last.getContext("2d").drawImage(canvas, 0, 0);
        return;
      }
      return specs(t - USED);
    },
  };
}
