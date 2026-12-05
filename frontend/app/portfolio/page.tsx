import type { Metadata } from "next";
import { getProject, getProjects, getSiteBundle } from "@/lib/api";
import { pickWork } from "@/lib/home";
import { activeCategory } from "@/lib/work";
import { textOf } from "@/lib/text-defaults";
import WorkView from "@/components/views/WorkView";
import { alternatesFor } from "@/lib/canonical";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = textOf(await getSiteBundle().catch(() => null));
  return {
    title: t.work_meta_title || undefined,
    description: t.work_meta_description || undefined,
    alternates: alternatesFor("/portfolio"),
    openGraph: { type: "website", title: t.work_meta_title || undefined, description: t.work_meta_description || undefined, url: "/portfolio" },
  };
}

export default async function PortfolioIndex({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const { category } = await searchParams;
  const [bundle, projects] = await Promise.all([getSiteBundle().catch(() => null), getProjects()]);
  const t = textOf(bundle);
  const { flagship } = pickWork(projects);
  // The plate shows the source link, which only the full page carries.
  const plateDetail = flagship ? await getProject(flagship.meta.slug).catch(() => null) : null;
  const active = activeCategory(projects, Array.isArray(category) ? category[0] : category);
  return <WorkView projects={projects} category={active} plateDetail={plateDetail} t={t} />;
}
