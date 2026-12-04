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

  useEffect(() => {
    const img = imgRef.current;
    if (!src || failed) return;
    if (!lqip) {
      if (imgRef.current?.complete && imgRef.current.naturalWidth === 0) setFailed(true);
      return;
    }
    if (img?.complete) {
      // Settled before hydration: either cached (skip the art) or broken.
      if (img.naturalWidth > 0) setLoaded(true);
      else setFailed(true);
      return;
    }
    let cancelled = false;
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
      } catch {
        /* a tainted canvas: skip the art, the image still loads */
      }
    };
    probe.src = mediaUrl(lqip);
    return () => {
      cancelled = true;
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
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={imgClassName}
      style={art && !loaded ? { opacity: 0 } : undefined}
    />
  );
  if (!lqip) return real;

  const rows = gridRows(cols, width, height);
  return (
    <div className={`ascii-img ${className}`.trim()} style={{ aspectRatio: `${width} / ${height}` }} data-state={loaded ? "loaded" : art ? "ascii" : "idle"}>
      {art ? (
        <pre
          aria-hidden="true"
          style={{
            fontSize: `calc(100cqw / ${cols * 0.6})`,
            lineHeight: `calc(100cqw * ${height / width} / ${rows})`,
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
