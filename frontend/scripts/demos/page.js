// The browser's side of gen-demos.mjs: draws a film (draw.js), encodes it with
// WebCodecs and hands the file back. Nothing else needs to be installed for it.
import { painter } from "./draw.js";
import { FPS, films, wordsFor } from "./films.js";
import { webm } from "./webm.js";

const SECONDS_TO_KEY = 5; // between two frames a viewer can jump to
const BITRATE = 500_000; // most of a film stands still, and this keeps its words sharp

const canvas = document.querySelector("canvas");
const picture = async (url) => createImageBitmap(await (await fetch(url)).blob());

// The opening clip's frames, one for each of the film's.
async function clipFrames(slug, { length, parts }) {
  const video = document.createElement("video");
  video.muted = true;
  video.src = `/takes/open/${slug}.mp4`;
  await new Promise((resolve) => (video.onloadeddata = resolve));
  const cuts = parts ?? [[0, video.duration - 0.05]];
  const whole = cuts.reduce((sum, [from, to]) => sum + to - from, 0);
  const speed = Math.min(1, whole / length);
  const frames = [];
  let shown = -1;
  for (let i = 0; i < Math.round(length * FPS); i++) {
    let left = Math.min(whole, (i / FPS) * speed);
    let at = cuts.at(-1)[1];
    for (const [from, to] of cuts) {
      if (left <= to - from) {
        at = from + left;
        break;
      }
      left -= to - from;
    }
    at = Math.round(at * 24) / 24; // the clips have 24 frames a second
    if (at !== shown) {
      video.currentTime = at + 0.01;
      await new Promise((resolve) => (video.onseeked = resolve));
      await new Promise(requestAnimationFrame);
      frames.push(await createImageBitmap(video));
      shown = at;
    } else frames.push(frames.at(-1));
  }
  return frames;
}

window.film = async (slug, locale) => {
  const film = films[slug];
  const take = film.take ? await (await fetch(`/takes/${film.take}/log.json`)).json() : {};
  const [clips, icons] = await Promise.all([clipFrames(slug, film.open), (await fetch("/icons.json")).json()]);
  await Promise.all([document.fonts.load("650 40px Hanken"), document.fonts.load("850 40px Hanken")]);

  // The recording's pictures, a few at a time: all of them would fill the memory.
  const held = new Map();
  const nameAt = (time) => take.frames.findLast(([at]) => at <= time * 1000 + 8)?.[1] ?? take.frames[0][1];
  const scene = painter(canvas, {
    film,
    take,
    icons,
    words: wordsFor(slug, locale),
    clip: (time) => clips[Math.min(clips.length - 1, Math.round(time * FPS))],
    frameAt: (time) => held.get(nameAt(time)),
  });
  const paint = async (time) => {
    for (const name of scene.needs(time).map(nameAt)) {
      if (held.has(name)) continue;
      if (held.size > 12) held.delete(held.keys().next().value);
      held.set(name, await picture(`/takes/${film.take}/${name}`));
    }
    scene.paint(time);
  };
  const keep = async (name, body) => void (await fetch(`/out/${name}`, { method: "PUT", body }));
  const name = locale === "en" ? slug : `${slug}.${locale}`;

  return {
    length: scene.length,
    paint,
    async save() {
      const count = Math.round(scene.length * FPS);
      const frames = [];
      let failed;
      const encoder = new VideoEncoder({
        output(chunk) {
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);
          frames.push({ time: Math.round(chunk.timestamp / 1000), key: chunk.type === "key", data });
        },
        error: (error) => (failed = error),
      });
      encoder.configure({
        codec: "vp09.00.40.08",
        width: canvas.width,
        height: canvas.height,
        framerate: FPS,
        bitrate: BITRATE,
        bitrateMode: "variable",
        latencyMode: "quality",
        hardwareAcceleration: "prefer-software",
      });
      for (let i = 0; i < count && !failed; i++) {
        await paint(i / FPS);
        const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
        encoder.encode(frame, { keyFrame: i % (FPS * SECONDS_TO_KEY) === 0 });
        frame.close();
        while (encoder.encodeQueueSize > 4) await new Promise((resolve) => setTimeout(resolve, 2));
      }
      await encoder.flush();
      if (failed) throw failed;
      const file = webm(frames, { width: canvas.width, height: canvas.height, duration: (count * 1000) / FPS });
      await keep(`${name}.webm`, file);
      // The poster is the opening with its title written.
      await paint(film.open.length - 0.7);
      await keep(`${name}.webp`, await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.82)));
      return file.length;
    },
  };
};
window.ready = true;
