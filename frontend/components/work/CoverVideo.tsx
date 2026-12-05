"use client";

import { useEffect, useRef } from "react";
import { mediaUrl } from "@/lib/api";

/** The case-study loop: muted, looping, inline, the cover image as its poster.
    Under `prefers-reduced-motion` it stays on the poster. */
export default function CoverVideo({ src, mime, poster, label }: { src: string; mime: string; poster?: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    // React does not render `muted` into server HTML, and autoplay needs it first.
    v.muted = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) v.pause();
    else v.play().catch(() => {});
  }, []);
  return (
    <video ref={ref} autoPlay loop muted playsInline preload="metadata" poster={poster ? mediaUrl(poster) : undefined} aria-label={label}>
      <source src={mediaUrl(src)} type={mime || undefined} />
    </video>
  );
}
