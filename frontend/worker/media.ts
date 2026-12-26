// Byte ranges for the demo videos. Cloudflare answers a Range request for an
// asset with the whole file and a 200. Safari plays a video only from a server
// that honours ranges, and other browsers cannot jump ahead without them, so
// wrangler.jsonc sends the videos here first.
import type { Stub } from "./env.ts";

export const isMediaRequest = (url: URL) => url.pathname.startsWith("/assets/") && url.pathname.endsWith(".webm");

// One range: "bytes=0-99", "bytes=100-" or, for the last hundred, "bytes=-100".
// Null for anything else, several ranges included. A server may ignore a Range
// it does not support and send the whole file.
function parseRange(header: string, size: number): { start: number; end: number } | "unsatisfiable" | null {
  const [, first, last] = /^bytes=(\d*)-(\d*)$/.exec(header.trim()) ?? [];
  if (!first && !last) return null;
  if (first && last && Number(last) < Number(first)) return null;
  const start = first ? Number(first) : Math.max(size - Number(last), 0);
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  return start < size ? { start, end } : "unsatisfiable";
}

export async function handleMedia(request: Request, assets: Stub): Promise<Response> {
  const file = await assets.fetch(request);
  // A 404, or a 304 for a copy the browser already holds.
  if (file.status !== 200) return file;

  const headers = new Headers(file.headers);
  headers.set("Accept-Ranges", "bytes");
  const range = request.headers.get("Range");
  // If-Range asks for the part only if the file is still the one the browser
  // has a part of.
  const condition = request.headers.get("If-Range");
  const wanted = request.method === "GET" && range && (!condition || condition === headers.get("ETag"));
  if (!wanted) return new Response(file.body, { status: 200, headers });

  // A demo is a few megabytes, well inside the memory a Worker is given.
  const bytes = await file.arrayBuffer();
  const part = parseRange(range, bytes.byteLength);
  if (part === null) return new Response(bytes, { status: 200, headers });
  headers.delete("Content-Length");
  if (part === "unsatisfiable") {
    // The file's own rule keeps an answer for a year, and this one is a refusal.
    headers.set("Cache-Control", "no-store");
    headers.set("Content-Range", `bytes */${bytes.byteLength}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${part.start}-${part.end}/${bytes.byteLength}`);
  return new Response(bytes.slice(part.start, part.end + 1), { status: 206, headers });
}
