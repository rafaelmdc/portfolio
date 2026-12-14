import type {
  SiteBundle,
  BlogListItem,
  BlogDetail,
  ProjectListItem,
  ProjectDetail,
} from "./types";

// Server-side (SSR) base URL for the headless Wagtail backend. In production
// this is an internal/in-cluster address that is NOT exposed to the public
// internet; the browser never uses it (see mediaUrl + next.config rewrites).
const INTERNAL_API_URL = (
  process.env.INTERNAL_API_URL ||
  process.env.WAGTAIL_API_URL ||
  "http://localhost:3000"
).replace(/\/$/, "");

const REVALIDATE = Number(process.env.API_REVALIDATE ?? 300); // seconds (ISR); 0 in e2e

/** Every CMS fetch carries this tag, so /api/revalidate can drop them all at once. */
export const CMS_TAG = "cms";

/**
 * Browser-facing asset URL (images, CV, documents). These are served
 * same-origin and proxied to the backend by next.config `rewrites()`, so a
 * backend-relative path (e.g. "/media/…") is returned unchanged. Absolute
 * URLs (external) pass through.
 */
export function mediaUrl(path: string | null | undefined): string {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return path;
}

/**
 * Absolute, server-side-fetchable URL for a backend asset (e.g. an image
 * rendition). Used where a fetcher needs a full URL — OG image generation,
 * feeds — and must hit the in-cluster backend directly (not via Cloudflare).
 */
export function assetUrl(path: string | null | undefined): string {
  if (!path) return "";
  if (/^https?:\/\//.test(path)) return path;
  return `${INTERNAL_API_URL}${path}`;
}

async function getJSON<T>(path: string): Promise<T> {
  // Server-side fetch goes straight to the internal backend (no proxy hop).
  const res = await fetch(`${INTERNAL_API_URL}${path}`, {
    next: { revalidate: REVALIDATE, tags: [CMS_TAG] },
  });
  if (!res.ok) {
    throw new Error(`API ${path} -> ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export function getSiteBundle(): Promise<SiteBundle> {
  return getJSON<SiteBundle>("/api/v2/site/");
}

const BLOG_FIELDS =
  "intro,date,kind,featured,hero_thumb,card_thumb,card_lqip,tag_names,reading_time_minutes";
const BLOG_DETAIL_FIELDS =
  "intro,date,featured,hero_image,hero_lqip,hero_caption,reading_time_minutes,tag_names,body,kind,notes,related_project,seo_title,search_description";
const PROJECT_FIELDS =
  "subtitle,date,cover_thumb,card_thumb,card_lqip,tag_names," +
  "kind,category,category_order,status,flagship,end_date,card_caption";
const PROJECT_DETAIL_FIELDS =
  "subtitle,date,result_metric,tech_list,problem,approach,outcome," +
  "cover_image,cover_lqip,external_url,github_url,tag_names,body," +
  "kind,category,status,flagship,end_date,card_caption," +
  "status_note,role,badges,cover_video,cover_video_label,seo_title,search_description";

type ApiList<T> = { meta: { total_count: number }; items: T[] };

export async function getBlogPosts(): Promise<BlogListItem[]> {
  const data = await getJSON<ApiList<BlogListItem>>(
    `/api/v2/pages/?type=cms.BlogPage&fields=${BLOG_FIELDS}&order=-date&limit=50`,
  );
  return data.items;
}

export async function getBlogPost(slug: string): Promise<BlogDetail | null> {
  const data = await getJSON<ApiList<BlogDetail>>(
    `/api/v2/pages/?type=cms.BlogPage&slug=${encodeURIComponent(slug)}&fields=${BLOG_DETAIL_FIELDS}`,
  );
  return data.items[0] ?? null;
}

export async function getProjects(): Promise<ProjectListItem[]> {
  const data = await getJSON<ApiList<ProjectListItem>>(
    `/api/v2/pages/?type=cms.PortfolioProjectPage&fields=${PROJECT_FIELDS}&order=-date&limit=50`,
  );
  return data.items;
}

export async function getProject(slug: string): Promise<ProjectDetail | null> {
  const data = await getJSON<ApiList<ProjectDetail>>(
    `/api/v2/pages/?type=cms.PortfolioProjectPage&slug=${encodeURIComponent(slug)}&fields=${PROJECT_DETAIL_FIELDS}`,
  );
  return data.items[0] ?? null;
}

/* ---- list navigation helpers (shared by blog + project detail) ---- */
type Nav = { title: string; slug: string };
type NavItem = { title: string; meta: { slug: string }; tag_names: string[]; date?: string | null };

/** Previous/next siblings of `slug` in an ordered list (list is newest-first). */
export function adjacent<T extends NavItem>(
  list: T[],
  slug: string,
): { prev: Nav | null; next: Nav | null } {
  const i = list.findIndex((x) => x.meta.slug === slug);
  if (i === -1) return { prev: null, next: null };
  const at = (j: number): Nav | null =>
    list[j] ? { title: list[j].title, slug: list[j].meta.slug } : null;
  // Newest-first: "next" (newer) is the previous index, "prev" (older) is next.
  return { next: at(i - 1), prev: at(i + 1) };
}

/** Up to `n` items sharing the most tags with `item` (excludes itself); equal
    scores go to the newest first. */
export function related<T extends NavItem>(list: T[], item: T, n = 3): T[] {
  const tags = new Set(item.tag_names);
  return list
    .filter((x) => x.meta.slug !== item.meta.slug)
    .map((x) => ({ x, score: x.tag_names.filter((t) => tags.has(t)).length }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || (b.x.date ?? "").localeCompare(a.x.date ?? ""))
    .slice(0, n)
    .map((s) => s.x);
}

// Detail fields requested per page type when rendering a CMS draft preview.
const PREVIEW_FIELDS: Record<string, string> = {
  "cms.blogpage": BLOG_DETAIL_FIELDS,
  "cms.portfolioprojectpage": PROJECT_DETAIL_FIELDS,
};

/**
 * Fetch an unsaved DRAFT page for the CMS preview. The backend's
 * /api/v2/page_preview/ endpoint reconstructs the edited page from a signed
 * token (see wagtail_headless_preview). Never cached — drafts change per edit.
 */
export async function getPreview(
  contentType: string,
  token: string,
): Promise<Record<string, unknown> | null> {
  const fields = PREVIEW_FIELDS[contentType.toLowerCase()] ?? "";
  const qs = new URLSearchParams({ content_type: contentType, token });
  if (fields) qs.set("fields", fields);
  const res = await fetch(`${INTERNAL_API_URL}/api/v2/page_preview/?${qs}`, {
    cache: "no-store",
  });
  if (!res.ok) return null;
  return res.json() as Promise<Record<string, unknown>>;
}
