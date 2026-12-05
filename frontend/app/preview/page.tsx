import { getPreview, getSiteBundle, getProjects, getBlogPosts, getProject } from "@/lib/api";
import { pickWork } from "@/lib/home";
import { textOf, type SiteText } from "@/lib/text-defaults";
import type { BlogDetail, ProjectDetail } from "@/lib/types";
import HomeView from "@/components/views/HomeView";
import BlogPostView from "@/components/views/BlogPostView";
import ProjectView from "@/components/views/ProjectView";

// Drafts change on every edit and the token is per-preview, so never cache.
export const dynamic = "force-dynamic";

function Notice({ message, t }: { message: string; t: SiteText }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-3 px-7 text-center">
      <p className="font-mono text-[13px] text-muted">{t.preview_label}</p>
      <h1 className="font-mono text-[24px] font-medium">{message}</h1>
      <p className="text-[14px] text-muted">{t.preview_hint}</p>
    </main>
  );
}

export default async function PreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ content_type?: string; token?: string }>;
}) {
  const { content_type, token } = await searchParams;
  const t = textOf(await getSiteBundle().catch(() => null));
  if (!content_type || !token) {
    return <Notice message={t.preview_missing} t={t} />;
  }

  const draft = await getPreview(content_type, token);
  if (!draft) {
    return <Notice message={t.preview_expired} t={t} />;
  }

  switch (content_type.toLowerCase()) {
    case "cms.homepage": {
      // The home page is built entirely from the site bundle (settings, CV
      // models) and the project and post lists; the draft page has nothing of
      // its own to overlay, so preview renders exactly what the live page does.
      const [bundle, projects, posts] = await Promise.all([getSiteBundle(), getProjects(), getBlogPosts()]);
      const { flagship } = pickWork(projects);
      const flagshipDetail = flagship ? await getProject(flagship.meta.slug).catch(() => null) : null;
      return <HomeView bundle={bundle} projects={projects} posts={posts} flagshipDetail={flagshipDetail} />;
    }
    case "cms.blogpage":
      return (
        <BlogPostView
          post={draft as unknown as BlogDetail}
          t={t}
        />
      );
    case "cms.portfolioprojectpage":
      return (
        <ProjectView
          project={draft as unknown as ProjectDetail}
          t={t}
        />
      );
    default:
      return <Notice message={t.preview_unsupported} t={t} />;
  }
}
