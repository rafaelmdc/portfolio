import { ImageResponse } from "next/og";
import { getProject, getSiteBundle } from "@/lib/api";
import { textOf } from "@/lib/text-defaults";
import { OG_SIZE, OG_CONTENT_TYPE, CardFrame, getOgFonts, clip } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = await getProject(slug);
  const fonts = await getOgFonts();
  const t = textOf(await getSiteBundle().catch(() => null));
  return new ImageResponse(
    (
      <CardFrame
        eyebrow={project?.tech_list?.[0] || t.og_project_label}
        title={clip(project?.title || t.site_name, 70)}
        name={t.site_name}
        domain={t.og_domain}
        subtitle={clip(project?.result_metric || project?.subtitle || "", 120)}
      />
    ),
    { ...size, fonts },
  );
}
