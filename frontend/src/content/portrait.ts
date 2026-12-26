// The hero portrait's responsive sources: the photo with its background cut
// away. The hero renders them and the home page's <head> preloads the AVIF set
// from the same values, so the preload always matches the image the browser
// picks and it is fetched once.

const widths = [360, 560, 840] as const;

const srcset = (format: "avif" | "webp") => widths.map((width) => `/images/portrait-${width}.${format} ${width}w`).join(", ");

export const PORTRAIT = {
  avif: srcset("avif"),
  webp: srcset("webp"),
  cutout: "/images/portrait-840.webp",
  // The photo as taken, for the structured data.
  fallback: "/images/Profile.webp",
  // The rendered width, as Hero.css sets it.
  sizes: "(min-width: 64rem) 33rem, min(26rem, 100vw)",
  width: 840,
  height: 794,
} as const;
