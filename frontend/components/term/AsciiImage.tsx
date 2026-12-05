"use client";

import { useEffect, useRef, useState } from "react";
import { mediaUrl } from "@/lib/api";
import { gridRows, initials, toAscii } from "@/lib/ascii";
import { ASCII_SEEN_KEY } from "@/lib/intro";
import { whenBootDone } from "@/lib/boot";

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

/** How long the art takes to print, row by row (the board: 1s). */
export const ART_PRINT_MS = 1000;

/** The loading sequence, one phase at a time. CSS only reacts to the phase;
    every step waits for the one before it, never for a clock:

      idle ─(art ready ∧ on screen ∧ boot done)→ printing
           ─(print animation ended)──────────→ printed
           ─(photo decoded)──────────────────→ revealing
           ─(wipe animation ended)───────────→ done

    "done" straight away when the sequence should not play: it already played
    for this image in this session, motion is reduced, or the art can't be
    drawn. So a page change, a cache hit or a slow network can never leave it
    half-played: it plays whole, once, or not at all. */
type Phase = "idle" | "printing" | "printed" | "revealing" | "done";

function reducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Images whose sequence already played this session (cleared by a new intro). */
function seen(): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(ASCII_SEEN_KEY) || "[]") as string[]);
  } catch {
    return new Set();
  }
}
function markSeen(src: string) {
  try {
    const s = seen();
    s.add(src);
    sessionStorage.setItem(ASCII_SEEN_KEY, JSON.stringify([...s].slice(-200)));
  } catch {
    /* storage off: the sequence just plays again next time */
  }
}

/** Draw the tiny placeholder into a `cols` × rows grid and turn it into ASCII. */
function drawArt(lqip: string, cols: number, rows: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const probe = new Image();
    probe.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = cols;
        canvas.height = rows;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return reject(new Error("no 2d context"));
        ctx.drawImage(probe, 0, 0, cols, rows);
        resolve(toAscii(ctx.getImageData(0, 0, cols, rows).data, cols, rows));
      } catch (e) {
        reject(e); // tainted canvas
      }
    };
    probe.onerror = () => reject(new Error("placeholder failed"));
    probe.src = mediaUrl(lqip);
  });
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

/** An image that arrives as ASCII art drawn from its tiny `lqip` rendition:
    the art prints row by row, then the photo wipes down over it. The `<img>`
    keeps its width and height, so nothing shifts. Without JS the photo simply
    shows (the hiding rules key on `html[data-js]`). */
export default function AsciiImage(props: Props) {
  // Keyed on the sources so a reused instance starts from scratch.
  return <AsciiImageInner key={`${props.src ?? ""}|${props.lqip ?? ""}`} {...props} />;
}

function AsciiImageInner({ src, lqip, alt, width = 1600, height = 900, cols = 72, className = "", imgClassName = "" }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [art, setArt] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const rows = gridRows(cols, width, height);

  // idle → printing (or straight to done)
  useEffect(() => {
    if (!src || !lqip || failed) return;
    const key = mediaUrl(src);
    if (reducedMotion() || seen().has(key)) {
      // Not an effect-time setState: one frame later (still before the photo
      // could be noticed missing, and never racing the sequence below).
      const raf = requestAnimationFrame(() => setPhase("done"));
      return () => cancelAnimationFrame(raf);
    }
    let cancelled = false;
    let artReady: string | null = null;
    let onScreen = false;
    let bootDone = false;
    const go = () => {
      if (cancelled || artReady === null || !onScreen || !bootDone) return;
      markSeen(key);
      setArt(artReady);
      setPhase("printing");
    };
    drawArt(lqip, cols, rows).then(
      (a) => {
        artReady = a;
        go();
      },
      () => !cancelled && setPhase("done"),
    );
    const io =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((es) => {
            if (es.some((e) => e.isIntersecting)) {
              onScreen = true;
              io?.disconnect();
              go();
            }
          }, { threshold: 0.2 });
    if (io && boxRef.current) io.observe(boxRef.current);
    else onScreen = true;
    const stopBoot = whenBootDone(() => {
      bootDone = true;
      go();
    });
    return () => {
      cancelled = true;
      io?.disconnect();
      stopBoot();
    };
  }, [src, lqip, failed, cols, rows]);

  // printed → revealing, once the photo can be painted
  useEffect(() => {
    if (phase !== "printed") return;
    const img = imgRef.current;
    if (!img) return;
    let cancelled = false;
    const ready = img.complete && img.naturalWidth > 0 ? Promise.resolve() : img.decode();
    ready.then(
      () => !cancelled && setPhase("revealing"),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [phase]);

  if (!src || failed) return <Placeholder alt={alt} width={width} height={height} className={className} />;

  const real = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src={mediaUrl(src)}
      alt={alt}
      width={width}
      height={height}
      // Eager when it may animate: the reveal waits on it, lazy would stall it.
      loading={lqip ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      onAnimationEnd={(e) => e.animationName === "photo-wipe" && setPhase("done")}
      className={imgClassName}
    />
  );
  if (!lqip) return real;

  return (
    <div ref={boxRef} className={`ascii-img ${className}`.trim()} style={{ aspectRatio: `${width} / ${height}` }} data-state={phase}>
      {art && phase !== "done" ? (
        <pre
          aria-hidden="true"
          style={
            {
              fontSize: `calc(100cqw / ${cols * 0.6})`,
              lineHeight: `calc(100cqw * ${height / width} / ${rows})`,
              "--rows": rows,
              "--print-ms": `${ART_PRINT_MS}ms`,
            } as React.CSSProperties
          }
          onAnimationEnd={(e) => e.animationName === "ascii-print" && setPhase("printed")}
        >
          {art}
        </pre>
      ) : null}
      {real}
    </div>
  );
}
