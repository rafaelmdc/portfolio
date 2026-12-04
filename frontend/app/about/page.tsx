import type { Metadata } from "next";
import { getSiteBundle } from "@/lib/api";
import { fill, textOf } from "@/lib/text-defaults";
import AboutView from "@/components/views/AboutView";
import { alternatesFor } from "@/lib/canonical";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const bundle = await getSiteBundle().catch(() => null);
  const t = textOf(bundle);
  const title = fill(t.about_meta_title, { name: bundle?.contact.full_name || t.site_handle });
  const description = t.about_meta_description || undefined;
  return {
    title: title || undefined,
    description,
    alternates: alternatesFor("/about"),
    openGraph: { type: "profile", title: title || undefined, description, url: "/about" },
  };
}

export default async function AboutPage() {
  const bundle = await getSiteBundle();
  return <AboutView bundle={bundle} />;
}
