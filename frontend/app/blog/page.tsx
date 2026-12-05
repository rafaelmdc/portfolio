import type { Metadata } from "next";
import { getBlogPost, getBlogPosts, getSiteBundle } from "@/lib/api";
import { textOf } from "@/lib/text-defaults";
import { activeKind, firstQuote } from "@/lib/writing";
import WritingView from "@/components/views/WritingView";
import { alternatesFor } from "@/lib/canonical";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = textOf(await getSiteBundle().catch(() => null));
  return {
    title: t.writing_meta_title || undefined,
    description: t.writing_meta_description || undefined,
    alternates: alternatesFor("/blog"),
    openGraph: { type: "website", title: t.writing_meta_title || undefined, description: t.writing_meta_description || undefined, url: "/blog" },
  };
}

export default async function BlogIndex({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string | string[] }>;
}) {
  const { kind } = await searchParams;
  const [bundle, posts] = await Promise.all([getSiteBundle().catch(() => null), getBlogPosts()]);
  const t = textOf(bundle);
  const featured = posts.find((p) => p.featured) ?? null;
  // The featured card quotes the post, which only the full page carries.
  const detail = featured ? await getBlogPost(featured.meta.slug).catch(() => null) : null;
  return (
    <WritingView
      posts={posts}
      kind={activeKind(kind)}
      featured={featured}
      quote={detail ? firstQuote(detail.body) : ""}
      now={bundle?.now ?? null}
      t={t}
    />
  );
}
