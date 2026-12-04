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

/**
 * Load a Google font as an ArrayBuffer for ImageResponse. Best-effort: parses
 * the CSS for the woff2 URL and fetches it. Returns null on any failure so the
 * card still renders with the system font instead of breaking.
 */
export async function loadGoogleFont(
  family: string,
  weight: number,
  text?: string,
): Promise<ArrayBuffer | null> {
  try {
    const params = new URLSearchParams({
      family: `${family}:wght@${weight}`,
    });
    if (text) params.set("text", text);
    const cssUrl = `https://fonts.googleapis.com/css2?${params}`;
    const css = await fetch(cssUrl, {
      headers: {
        // Desktop UA → Google serves woff2 with a stable url() we can parse.
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
    }).then((r) => r.text());
    const url = css.match(/src:\s*url\(([^)]+)\)\s*format\('(?:woff2|truetype)'\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

type OgFont = {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 700;
  style: "normal";
};

let fontsPromise: Promise<OgFont[]> | null = null;

/** JetBrains Mono for every card, loaded once and reused. Degrades to []. */
export function getOgFonts(): Promise<OgFont[]> {
  if (!fontsPromise) {
    fontsPromise = Promise.all([
      loadGoogleFont(OG_FONT, 400),
      loadGoogleFont(OG_FONT, 700),
    ]).then(([regular, bold]) => {
      const fonts: OgFont[] = [];
      if (regular) fonts.push({ name: OG_FONT, data: regular, weight: 400, style: "normal" });
      if (bold) fonts.push({ name: OG_FONT, data: bold, weight: 700, style: "normal" });
      return fonts;
    });
  }
  return fontsPromise;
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
