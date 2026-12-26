import { clamp } from "@/components/ui/ease.ts";
import { byFinger } from "@/later.ts";

// The rim of a pane of glass bends what passes under it: near the edge it shows
// the page from further in, stretched, with the colours a little apart; the
// middle is only frosted. The browser is told by a picture of the pane, in
// which red and green say where each pixel is taken from and blue where the
// rim is. Chromium alone draws a page through such a filter, and it is made for
// every picture of a page that moves, which is too much for a phone; elsewhere
// the pane is frosted all over (components.css).

const BEND = 0.7; // how far in the rim looks, in heights of the pane
const RIM = 12; // how wide the rim is, at most
const SETTLED = 90; // milliseconds without a change
const KEPT = 2; // sizes of each pane, the folded and the open one
const SPREAD = [1, 1.03, 1.06]; // how far red, green and blue are bent

const SVG = "http://www.w3.org/2000/svg";

function picture(width: number, height: number, radius: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  // Kept in memory: read back from the graphics card, the picture takes a
  // second in a browser that has just started.
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  const image = pen.createImageData(width, height);
  const rim = Math.min(RIM, height / 2);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // How deep inside the rounded edge the pixel is, and which way is out.
      const px = x + 0.5 - width / 2;
      const py = y + 0.5 - height / 2;
      const qx = Math.abs(px) - width / 2 + radius;
      const qy = Math.abs(py) - height / 2 + radius;
      const corner = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
      const deep = radius - corner - Math.min(Math.max(qx, qy), 0);
      const [nx, ny] = corner > 0 ? [Math.max(qx, 0) / corner, Math.max(qy, 0) / corner] : qx > qy ? [1, 0] : [0, 1];
      const t = clamp(deep / rim);
      const bend = (1 - t) ** 2.4;
      const at = (y * width + x) * 4;
      image.data[at] = 128 - 127 * nx * Math.sign(px) * bend;
      image.data[at + 1] = 128 - 127 * ny * Math.sign(py) * bend;
      image.data[at + 2] = 255 * (1 - t) ** 0.7;
      image.data[at + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

// The colour matrix that lets one of the three channels through, and the alpha.
const only = (channel: number) =>
  [0, 1, 2, 3].flatMap((row) => [0, 1, 2, 3, 4].map((column) => Number(row === column && (row === channel || row === 3)))).join(" ");

function filterOf(id: string, width: number, height: number, radius: number) {
  const part = (name: string, attributes: Record<string, string | number>, ...children: Element[]) => {
    const element = document.createElementNS(SVG, name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
    element.append(...children);
    return element;
  };
  const size = { x: 0, y: 0, width, height };
  return part(
    "filter",
    { id, ...size, filterUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" },
    part("feImage", { ...size, href: picture(width, height, radius), preserveAspectRatio: "none", result: "pane" }),
    part("feGaussianBlur", { in: "SourceGraphic", stdDeviation: 9 }),
    part("feColorMatrix", { type: "saturate", values: 1.5, result: "frosted" }),
    part("feGaussianBlur", { in: "SourceGraphic", stdDeviation: 1.5, result: "clear" }),
    ...SPREAD.flatMap((far, channel) => [
      part("feDisplacementMap", { in: "clear", in2: "pane", scale: 2 * BEND * height * far, xChannelSelector: "R", yChannelSelector: "G" }),
      part("feColorMatrix", { type: "matrix", values: only(channel), result: `light${channel}` }),
    ]),
    part("feBlend", { in: "light0", in2: "light1", mode: "screen" }),
    part("feBlend", { in2: "light2", mode: "screen", result: "bent" }),
    part("feColorMatrix", { in: "pane", type: "matrix", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0", result: "rim" }),
    part("feComposite", { in: "bent", in2: "rim", operator: "in", result: "edge" }),
    part("feMerge", {}, part("feMergeNode", { in: "frosted" }), part("feMergeNode", { in: "edge" }))
  );
}

// Makes glass of the panes, again whenever one has changed its size, until the
// function it returns is called. While it grows or shrinks (layout/fold.ts) it is
// only frosted: to cut a pane for every frame would take longer than the frame.
export function glaze(panes: HTMLElement[]) {
  if (!("userAgentData" in navigator) || byFinger() || matchMedia("(prefers-reduced-transparency: reduce)").matches) return () => {};
  const filters = document.createElementNS(SVG, "svg");
  filters.setAttribute("class", "glass__filters");
  filters.setAttribute("aria-hidden", "true");
  document.body.append(filters);
  const cut = (pane: HTMLElement, index: number) => {
    const { offsetWidth: width, offsetHeight: height } = pane;
    if (!width) return;
    const id = `glass-${index}-${width}-${height}`;
    if (!document.getElementById(id)) {
      const radius = Math.min(height / 2, parseFloat(getComputedStyle(pane).borderRadius) || 0);
      const old = [...filters.children].filter((filter) => filter.id.startsWith(`glass-${index}-`));
      filters.append(filterOf(id, width, height, radius));
      for (const filter of old.slice(0, 1 - KEPT)) filter.remove();
    }
    pane.style.backdropFilter = `url("#${id}")`;
  };
  const waiting: number[] = [];
  const watcher = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const pane = target as HTMLElement;
      const index = panes.indexOf(pane);
      pane.style.backdropFilter = "";
      clearTimeout(waiting[index]);
      waiting[index] = window.setTimeout(() => cut(pane, index), SETTLED);
    }
  });
  for (const pane of panes) watcher.observe(pane);
  return () => {
    watcher.disconnect();
    waiting.forEach(clearTimeout);
    filters.remove();
    for (const pane of panes) pane.style.backdropFilter = "";
  };
}
