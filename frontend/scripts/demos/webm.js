// Writes encoded VP9 frames as a WebM file whose index stands before the
// pictures, so that a browser can move about in it while it is still loading.

const bytes = (...parts) => {
  const all = parts.flat().map((part) => (part instanceof Uint8Array ? part : Uint8Array.from([part])));
  const out = new Uint8Array(all.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of all) {
    out.set(part, at);
    at += part.length;
  }
  return out;
};

// Eight bytes for every length: longer than most need, but the same for all,
// so that the index can be written before the sizes it depends on are known.
const size = (n) => {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setBigUint64(0, BigInt(n));
  out[0] |= 1;
  return out;
};

const id = (hex) => Uint8Array.from(hex.match(/../g), (pair) => parseInt(pair, 16));
const element = (name, ...content) => {
  const body = bytes(...content);
  return bytes(id(name), size(body.length), body);
};
const uint = (name, value, width = 8) => {
  const all = new Uint8Array(8);
  new DataView(all.buffer).setBigUint64(0, BigInt(value));
  return element(name, all.slice(8 - width));
};
const text = (name, value) => element(name, new TextEncoder().encode(value));
const float = (name, value) => {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setFloat64(0, value);
  return element(name, out);
};

// frames: [{ time (ms), key, data }], in order, the first of them a key frame.
export function webm(frames, { width, height, duration }) {
  const header = element(
    "1A45DFA3",
    uint("4286", 1, 1),
    uint("42F7", 1, 1),
    uint("42F2", 4, 1),
    uint("42F3", 8, 1),
    text("4282", "webm"),
    uint("4287", 4, 1),
    uint("4285", 2, 1)
  );
  const info = element("1549A966", uint("2AD7B1", 1_000_000, 4), float("4489", duration), text("4D80", "gen-demos"), text("5741", "gen-demos"));
  // BT.709 in the limited range, which is what the encoder is asked for.
  const colour = element("55B0", uint("55B1", 1, 1), uint("55B9", 1, 1), uint("55BA", 1, 1), uint("55BB", 1, 1));
  const tracks = element(
    "1654AE6B",
    element(
      "AE",
      uint("D7", 1, 1),
      uint("73C5", 1, 1),
      uint("83", 1, 1),
      text("86", "V_VP9"),
      element("E0", uint("B0", width, 2), uint("BA", height, 2), colour)
    )
  );

  // A cluster begins at every key frame, so each is a place to start from.
  const clusters = [];
  for (const frame of frames) {
    if (frame.key) clusters.push({ time: frame.time, blocks: [] });
    const cluster = clusters.at(-1);
    const head = new Uint8Array(4);
    const view = new DataView(head.buffer);
    head[0] = 0x81;
    view.setInt16(1, frame.time - cluster.time);
    head[3] = frame.key ? 0x80 : 0;
    cluster.blocks.push(element("A3", head, frame.data));
  }
  const written = clusters.map(({ time, blocks }) => element("1F43B675", uint("E7", time), ...blocks));

  const cues = (starts) =>
    element("1C53BB6B", ...clusters.map(({ time }, i) => element("BB", uint("B3", time), element("B7", uint("F7", 1, 1), uint("F1", starts[i])))));
  const before = info.length + tracks.length + cues(clusters.map(() => 0)).length;
  let at = before;
  const starts = written.map((cluster) => {
    const start = at;
    at += cluster.length;
    return start;
  });
  return bytes(header, element("18538067", info, tracks, cues(starts), ...written));
}
