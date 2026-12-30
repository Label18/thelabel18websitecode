"use client";

const ORIGINAL = "/storage/v1/object/public/";
const RESIZED = "/storage/v1/render/image/public/";
const MAX_WIDTH = 2400;

/**
 * Asks Supabase for a copy of the photo in the size shown on screen: about 40-90 KB
 * instead of the 2-3 MB original. Images in public/ are already small and stay as they are.
 */
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  // One address for every size, so the browser downloads it once. Without the "?" Next.js warns.
  if (src.startsWith("/") && !src.includes("?")) return `${src}?v=1`;
  if (!src.includes(ORIGINAL) || /\.(svg|gif)(\?|$)/i.test(src)) return src;
  const [path] = src.split("?");
  return `${path.replace(ORIGINAL, RESIZED)}?width=${Math.min(width, MAX_WIDTH)}&quality=${quality ?? 75}&resize=contain`;
}

/** The full photo behind a resized address, or null when it is not a resized one. */
export function originalImageUrl(url: string) {
  return url.includes(RESIZED) ? url.replace(RESIZED, ORIGINAL).split("?")[0] : null;
}
