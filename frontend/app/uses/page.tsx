import type { Metadata } from "next";
import { getSiteBundle } from "@/lib/api";
import { textOf } from "@/lib/text-defaults";
import { activeProject, projectChips } from "@/lib/uses";
import UsesView from "@/components/views/UsesView";
import { alternatesFor } from "@/lib/canonical";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = textOf(await getSiteBundle().catch(() => null));
  return {
    title: t.uses_meta_title || undefined,
    description: t.uses_meta_description || undefined,
    alternates: alternatesFor("/uses"),
    openGraph: { type: "website", title: t.uses_meta_title || undefined, description: t.uses_meta_description || undefined, url: "/uses" },
  };
}

export default async function UsesPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string | string[] }>;
}) {
  const { project } = await searchParams;
  const bundle = await getSiteBundle().catch(() => null);
  const t = textOf(bundle);
  const uses = bundle?.uses ?? { intro: "", categories: [] };
  return <UsesView uses={uses} project={activeProject(project, projectChips(uses.categories.filter((c) => c.items.length), t))} t={t} />;
}
