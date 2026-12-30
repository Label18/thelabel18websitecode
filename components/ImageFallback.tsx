"use client";

import { useEffect } from "react";
import { originalImageUrl } from "@/lib/image-loader";

function showOriginal(img: HTMLImageElement) {
  const original = originalImageUrl(img.currentSrc || img.src);
  if (!original) return false;
  img.removeAttribute("srcset");
  img.src = original;
  return true;
}

/** If a resized photo cannot be loaded, shows the full photo instead of an empty box. */
export default function ImageFallback() {
  useEffect(() => {
    const onError = (event: Event) => {
      if (event.target instanceof HTMLImageElement && showOriginal(event.target)) event.stopPropagation();
    };
    // Image errors do not bubble, so listen on the way down.
    document.addEventListener("error", onError, true);
    // Photos that failed before this page became interactive.
    document.querySelectorAll("img").forEach((img) => {
      if (img.complete && img.naturalWidth === 0 && img.currentSrc) showOriginal(img);
    });
    return () => document.removeEventListener("error", onError, true);
  }, []);
  return null;
}
