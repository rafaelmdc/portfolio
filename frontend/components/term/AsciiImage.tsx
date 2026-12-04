"use client";

import { useEffect, useRef, useState } from "react";
import { mediaUrl } from "@/lib/api";
import { gridRows, initials, toAscii } from "@/lib/ascii";

type Props = {
  src?: string | null;
  lqip?: string | null;
  alt: string;
  width?: number;
  height?: number;
  /** Character columns of the placeholder art. */
  cols?: number;
  className?: string;
  imgClassName?: string;
};

/** How long the art shows for an image that finished downloading before the
    page hydrated (it would otherwise skip straight to the photo). */
const BRIEF_ART_MS = 1100;

/** The art prints row by row over this long (board: 1s, steps per row), and the
    photo never fades in before it has finished. */
export const ART_PRINT_MS = 1000;

/** True when this image came over the network during this page load rather
    than from the HTTP cache (Resource Timing: a cached response transfers 0 bytes). */
function downloadedThisLoad(img: HTMLImageElement): boolean {
  try {
    const url = img.currentSrc || img.src;
    return (performance.getEntriesByName(url) as PerformanceResourceTiming[]).some((e) => e.transferSize > 0);
  } catch {
    return false;
  }
}

function reducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Used when there is no image: bordered panel with the alt text's initials. */
function Placeholder({ alt, width, height, className }: { alt: string; width: number; height: number; className: string }) {
  const word = initials(alt);
  const inner = Math.max(word.length + 4, 9);
  const pad = (s: string) => {
    const left = Math.floor((inner - s.length) / 2);
    return " ".repeat(left) + s + " ".repeat(inner - s.length - left);
  };
  const art = ["+" + "-".repeat(inner) + "+", "|" + pad("") + "|", "|" + pad(word) + "|", "|" + pad("") + "|", "+" + "-".repeat(inner) + "+"].join("\n");
  return (
    <div role="img" aria-label={alt} className={`ascii-img ascii-empty ${className}`.trim()} style={{ aspectRatio: `${width} / ${height}` }}>
      <pre aria-hidden="true">{art}</pre>
    </div>
  );
}

/** An image that arrives as ASCII art (drawn from the tiny `lqip` rendition),
    then cross-fades to the real picture over 300ms. The `<img>` keeps its
    width and height, so nothing shifts. Without JS, or when the image is
    already cached, the real image simply shows. */
export default function AsciiImage(props: Props) {
  // Keyed on the sources so a reused instance starts from scratch.
  return <AsciiImageInner key={`${props.src ?? ""}|${props.lqip ?? ""}`} {...props} />;
}

function AsciiImageInner({ src, lqip, alt, width = 1600, height = 900, cols = 72, className = "", imgClassName = "" }: Props) {
  const [art, setArt] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  // When the art appeared, so the photo waits for the print to finish.
  const artAt = useRef<number | null>(null);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pendingReveal = useRef(false);
  useEffect(() => () => clearTimeout(revealTimer.current), []);
  // The print starts when the image scrolls into view, not when the page
  // loads — otherwise cards below the fold finish printing unseen.
  const boxRef = useRef<HTMLDivElement>(null);
  // Without IntersectionObserver, print straight away.
  const [inView, setInView] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const el = boxRef.current;
    if (!el || inView) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [inView]);
  useEffect(() => {
    if (!inView || !art || artAt.current !== null) return;
    artAt.current = performance.now();
    if (pendingReveal.current) {
      pendingReveal.current = false;
      revealTimer.current = setTimeout(() => setLoaded(true), ART_PRINT_MS + 80);
    }
  }, [inView, art]);

  function onImgLoad() {
    // Art ready but not on screen yet: reveal once it has printed in view.
    if (art && artAt.current === null) {
      pendingReveal.current = true;
      return;
    }
    const shown = artAt.current;
    if (shown === null) return setLoaded(true); // photo beat the art: just show it
    const wait = Math.max(0, ART_PRINT_MS + 80 - (performance.now() - shown));
    revealTimer.current = setTimeout(() => setLoaded(true), wait);
  }

  useEffect(() => {
    const img = imgRef.current;
    if (!src || failed) return;
    if (!lqip) {
      if (imgRef.current?.complete && imgRef.current.naturalWidth === 0) setFailed(true);
      return;
    }
    // Settled before hydration: broken, cached (skip the art), or downloaded
    // during this page load — then let the art show briefly so the arrival
    // reads as ASCII-first even on a fast connection (e.g. a hard reload).
    let holdMs = 0;
    if (img?.complete) {
      if (img.naturalWidth === 0) {
        setFailed(true);
        return;
      }
      if (!downloadedThisLoad(img) || reducedMotion()) {
        setLoaded(true);
        return;
      }
      holdMs = BRIEF_ART_MS;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const probe = new Image();
    probe.onload = () => {
      if (cancelled) return;
      const rows = gridRows(cols, width, height);
      const canvas = document.createElement("canvas");
      canvas.width = cols;
      canvas.height = rows;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(probe, 0, 0, cols, rows);
      try {
        setArt(toAscii(ctx.getImageData(0, 0, cols, rows).data, cols, rows));
        if (holdMs) timer = setTimeout(() => !cancelled && setLoaded(true), holdMs);
      } catch {
        /* a tainted canvas: skip the art, the image still loads */
        if (holdMs) setLoaded(true);
      }
    };
    probe.onerror = () => {
      if (!cancelled && holdMs) setLoaded(true);
    };
    probe.src = mediaUrl(lqip);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [src, lqip, cols, width, height, failed]);

  if (!src || failed) return <Placeholder alt={alt} width={width} height={height} className={className} />;

  const real = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src={mediaUrl(src)}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      onLoad={onImgLoad}
      onError={() => setFailed(true)}
      className={imgClassName}
      style={art && !loaded ? { opacity: 0 } : undefined}
    />
  );
  if (!lqip) return real;

  const rows = gridRows(cols, width, height);
  return (
    <div
      ref={boxRef}
      className={`ascii-img ${className}`.trim()}
      style={{ aspectRatio: `${width} / ${height}` }}
      data-state={loaded ? "loaded" : art ? "ascii" : "idle"}
      data-art={art ? "" : undefined}
    >
      {art ? (
        <pre
          aria-hidden="true"
          style={{
            fontSize: `calc(100cqw / ${cols * 0.6})`,
            lineHeight: `calc(100cqw * ${height / width} / ${rows})`,
            // printed row by row, like jp2a output scrolling in
            animation: `ascii-print ${ART_PRINT_MS}ms steps(${rows}) forwards`,
            animationPlayState: inView ? "running" : "paused",
            opacity: loaded ? 0 : 1,
          }}
        >
          {art}
        </pre>
      ) : null}
      {real}
    </div>
  );
}
