import { ImageResponse } from "next/og";
import { getSiteBundle, assetUrl } from "@/lib/api";
import { fill, textOf } from "@/lib/text-defaults";
import { OG_SIZE, OG_CONTENT_TYPE, OG_FONT, C, Strand, Wordmark, getOgFonts, clip } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
// Built from the live bundle on request: a build has no API, so a static card would bake in the fallback text.
export const dynamic = "force-dynamic";

// `generateImageMetadata` (not a static `alt`) so the description comes from the
// CMS. The card is served at /opengraph-image/card.
export async function generateImageMetadata() {
  const t = textOf(await getSiteBundle().catch(() => null));
  return [{ id: "card", alt: fill(t.og_alt_home, { name: t.site_name }), size, contentType }];
}

export default async function Image() {
  let bundle = null;
  try {
    bundle = await getSiteBundle();
  } catch {
    /* fall back to copy-only card */
  }
  const portrait = assetUrl(bundle?.images.home_profile?.url || bundle?.images.about_profile?.url);
  const t = textOf(bundle);
  const name = bundle?.contact.full_name || t.site_name;
  const role = bundle?.contact.role_title || t.og_home_role;
  const tagline = clip(bundle?.copy.hero_headline || t.og_home_tagline, 90);
  const fonts = await getOgFonts(name, role, tagline, t.site_name, t.og_domain);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: C.bg,
          backgroundImage: `radial-gradient(900px 600px at 0% 0%, ${C.hl} 0%, transparent 55%)`,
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
            padding: "72px 56px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 24,
              color: C.primary,
              fontWeight: 700,
            }}
          >
            {`# ${role}`}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div
              style={{
                display: "flex",
                fontWeight: 700,
                fontSize: 72,
                lineHeight: 1.05,
                color: C.ink,
              }}
            >
              {name}
            </div>
            <div style={{ display: "flex", fontSize: 28, color: C.muted, lineHeight: 1.4, maxWidth: 620 }}>
              {tagline}
            </div>
          </div>
          <Wordmark name={t.site_name} domain={t.og_domain} />
        </div>
        <div style={{ display: "flex", alignItems: "center", paddingRight: 64 }}>
          {portrait ? (
            <img
              alt=""
              src={portrait}
              width={360}
              height={360}
              style={{
                width: 360,
                height: 360,
                objectFit: "cover",
                borderRadius: 6,
                border: `2px solid ${C.border}`,
              }}
            />
          ) : (
            <Strand />
          )}
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
