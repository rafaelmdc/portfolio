import { ImageResponse } from "next/og";
import { getBlogPost, getSiteBundle } from "@/lib/api";
import { fill, textOf } from "@/lib/text-defaults";
import { OG_SIZE, OG_CONTENT_TYPE, CardFrame, getOgFonts, clip } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const revalidate = 3600;

// Served at /blog/<slug>/opengraph-image/card. `generateImageMetadata` carries
// the CMS-written alt (a static `alt` export cannot).
export async function generateImageMetadata({ params }: { params: { slug: string } | Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [post, bundle] = await Promise.all([getBlogPost(slug).catch(() => null), getSiteBundle().catch(() => null)]);
  const t = textOf(bundle);
  const alt = fill(t.og_alt_post, { title: post?.title || t.site_name, name: t.site_name });
  return [{ id: "card", alt, size, contentType }];
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  const fonts = await getOgFonts();
  const t = textOf(await getSiteBundle().catch(() => null));
  return new ImageResponse(
    (
      <CardFrame
        eyebrow={post?.tag_names?.[0] || t.og_post_label}
        title={clip(post?.title || t.site_name, 70)}
        name={t.site_name}
        domain={t.og_domain}
        subtitle={clip(post?.intro || "", 120)}
      />
    ),
    { ...size, fonts },
  );
}
