import React from "react";

// Shared building blocks for the dynamic OG images (next/og ImageResponse).
// ImageResponse only supports flexbox + a CSS subset, so everything here is
// inline-styled and every multi-child container is display:flex.

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

// The site's dark terminal tokens (mirrors app/globals.css :root).
export const C = {
  bg: "#0d0e14",
  panel: "#090a0f",
  surface: "#151722",
  ink: "#e8e8f0",
  muted: "#9293a8",
  border: "#252736",
  primary: "#a78bfa",
  hl: "rgba(167, 139, 250, 0.24)",
  nA: "#5fd39a",
  nC: "#7aa2ff",
  nG: "#f2b35b",
  nT: "#ff7a6e",
};

export const OG_FONT = "JetBrains Mono";

/** The Google Fonts CSS URL for one weight of a family. With `text` the file is
    built for exactly those characters, so every glyph the family has is in it
    (the default file is the Latin subset only and drops e.g. "∩" to a box). */
export function fontCssUrl(family: string, weight: number, text?: string): string {
  const params = new URLSearchParams({ family: `${family}:wght@${weight}` });
  if (text) params.set("text", text);
  return `https://fonts.googleapis.com/css2?${params}`;
}

/** How long one font request may take before the card renders without it. */
export const OG_FONT_TIMEOUT_MS = 3000;

/** Load a Google font as an ArrayBuffer for ImageResponse, or null on any failure
    (including a request that outlives `OG_FONT_TIMEOUT_MS`). */
async function fetchGoogleFont(cssUrl: string): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(cssUrl, {
      signal: AbortSignal.timeout(OG_FONT_TIMEOUT_MS),
      headers: {
        // Desktop UA: Google serves woff2/ttf with a stable url() we can parse.
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
    }).then((r) => r.text());
    const url = css.match(/src:\s*url\(([^)]+)\)\s*format\('(?:woff2|truetype)'\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url, { signal: AbortSignal.timeout(OG_FONT_TIMEOUT_MS) });
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

/** The family for exactly `text`; falls back to the Latin subset if that fails. */
export async function loadGoogleFont(family: string, weight: number, text?: string): Promise<ArrayBuffer | null> {
  if (text) {
    const exact = await fetchGoogleFont(fontCssUrl(family, weight, text));
    if (exact) return exact;
  }
  return fetchGoogleFont(fontCssUrl(family, weight));
}

/** Families tried, in order, for a glyph JetBrains Mono does not have (Google's
    cut has no "∩", for one). Satori falls back across every loaded font. */
const FALLBACKS = ["Noto Sans Math", "Noto Sans"];

type OgFont = {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 700;
  style: "normal";
};

const fontCache = new Map<string, Promise<OgFont[]>>();

/** JetBrains Mono (plus fallbacks for glyphs it lacks) for a card, built for the
    characters that card renders (pass every string on it, plus the static
    punctuation). Cached per text, but only once both JetBrains Mono weights
    loaded: a failed or timed-out load is dropped so the next request retries. */
export function getOgFonts(...strings: string[]): Promise<OgFont[]> {
  // Unique characters, so the URL stays short and the cache key is stable.
  const text = [...new Set(strings.join("") + "#$·0123456789ACGT")].join("");
  let p = fontCache.get(text);
  if (!p) {
    p = Promise.all([
      loadGoogleFont(OG_FONT, 400, text),
      loadGoogleFont(OG_FONT, 700, text),
      ...FALLBACKS.map((f) => loadGoogleFont(f, 400, text)),
    ]).then(([regular, bold, ...fallbacks]) => {
      const fonts: OgFont[] = [];
      if (regular) fonts.push({ name: OG_FONT, data: regular, weight: 400, style: "normal" });
      if (bold) fonts.push({ name: OG_FONT, data: bold, weight: 700, style: "normal" });
      fallbacks.forEach((data, i) => {
        if (data) fonts.push({ name: FALLBACKS[i], data, weight: 400, style: "normal" });
      });
      if ((!regular || !bold) && fontCache.get(text) === p) fontCache.delete(text);
      return fonts;
    });
    if (fontCache.size > 50) fontCache.clear();
    fontCache.set(text, p);
  }
  return p;
}

/** Truncate a string to n chars with an ellipsis. */
export function clip(s: string, n: number): string {
  const t = (s || "").trim();
  return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t;
}

const LETTERS: [string, string][] = "ATGCCAGTTGACGCTAAGCTTGCA"
  .split("")
  .map((l) => [l, { A: C.nA, C: C.nC, G: C.nG, T: C.nT }[l as "A"]]);

/** Decorative A/C/G/T column for the right edge of a card (not copy). */
export function Strand() {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, opacity: 0.55 }}>
      {LETTERS.map(([l, color], i) => (
        <div key={i} style={{ display: "flex", fontSize: 22, fontWeight: 700, color }}>
          {l}
        </div>
      ))}
    </div>
  );
}

/** Wordmark footer shared by every card: a prompt-style line. */
export function Wordmark({ name, domain }: { name: string; domain: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, color: C.muted, fontSize: 24 }}>
      <span style={{ color: C.nA, fontWeight: 700 }}>$</span>
      <span style={{ color: C.ink, fontWeight: 700 }}>{name}</span>
      <span>·</span>
      <span>{domain}</span>
    </div>
  );
}

/** The window chrome every card sits in: a purple edge bar, the content, the strand. */
export function CardFrame({
  eyebrow,
  title,
  subtitle,
  name,
  domain,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  name: string;
  domain: string;
}) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: C.bg,
        backgroundImage: `radial-gradient(900px 500px at 12% 0%, ${C.hl} 0%, transparent 55%)`,
        fontFamily: OG_FONT,
      }}
    >
      <div style={{ width: 14, height: "100%", background: C.primary }} />
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 64px",
        }}
      >
        <div style={{ display: "flex", fontSize: 26, color: C.primary, fontWeight: 700 }}>
          {`# ${eyebrow}`}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              display: "flex",
              fontWeight: 700,
              fontSize: title.length > 48 ? 52 : 64,
              lineHeight: 1.1,
              color: C.ink,
            }}
          >
            {title}
          </div>
          {subtitle ? (
            <div style={{ display: "flex", fontSize: 26, color: C.muted, lineHeight: 1.4 }}>{subtitle}</div>
          ) : null}
        </div>
        <Wordmark name={name} domain={domain} />
      </div>
      <div style={{ width: 160, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Strand />
      </div>
    </div>
  );
}
