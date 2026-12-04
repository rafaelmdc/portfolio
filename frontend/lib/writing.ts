import type { BlogListItem, StreamBlock } from "./types";
import type { SiteText } from "./text-defaults";

export const KINDS = ["essay", "til", "field-note"] as const;
export type Kind = (typeof KINDS)[number];

/** The pill colours (board v2.11 as ruled: essay C, TIL A, field note G). The
    words are CMS text; only the colours live here. */
export const KIND_COLOR: Record<Kind, string> = {
  essay: "var(--nC)",
  til: "var(--nA)",
  "field-note": "var(--nG)",
};

export const isKind = (k: string | undefined | null): k is Kind => KINDS.includes(k as Kind);

/** The `?kind=` value to filter by: one of the three kinds, else "" (all). */
export function activeKind(raw: string | string[] | undefined): Kind | "" {
  const k = Array.isArray(raw) ? raw[0] : raw;
  return isKind(k) ? k : "";
}

export function filterPosts(posts: BlogListItem[], kind: Kind | ""): BlogListItem[] {
  return kind ? posts.filter((p) => p.kind === kind) : posts;
}

/** Posts grouped by the year of their date, newest year and post first. */
export function groupByYear(posts: BlogListItem[]): { year: string; posts: BlogListItem[] }[] {
  const sorted = [...posts].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const out: { year: string; posts: BlogListItem[] }[] = [];
  for (const p of sorted) {
    const year = p.date.slice(0, 4);
    const last = out[out.length - 1];
    if (last?.year === year) last.posts.push(p);
    else out.push({ year, posts: [p] });
  }
  return out;
}

/** The tags used by the posts, most used first (ties alphabetical), at most `n`. */
export function topicsOf(posts: BlogListItem[], n = 6): string[] {
  const count = new Map<string, number>();
  for (const p of posts) for (const t of p.tag_names) count.set(t, (count.get(t) ?? 0) + 1);
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([t]) => t);
}

/** `Dec 2026` from an ISO date and the CMS month names; "" without a date. */
export function monthYear(date: string | null | undefined, months: string): string {
  if (!date) return "";
  const m = months.split(/\s+/)[Number(date.slice(5, 7)) - 1];
  return m ? `${m} ${date.slice(0, 4)}` : "";
}

export function kindLabel(kind: string | undefined, t: SiteText): string {
  switch (kind) {
    case "essay": return t.writing_kind_essay;
    case "til": return t.writing_kind_til;
    case "field-note": return t.writing_kind_field_note;
    default: return "";
  }
}

/** The first pull quote of a post body (a `quote` block), sections included. */
export function firstQuote(blocks: StreamBlock[]): string {
  for (const b of blocks) {
    const v = b.value as Record<string, unknown> | string | null;
    if (b.type === "quote") {
      const q = typeof v === "string" ? v : typeof v?.quote === "string" ? v.quote : "";
      if (q) return q;
    } else if (b.type === "section" && v && typeof v === "object" && Array.isArray(v.inner)) {
      const q = firstQuote(v.inner as StreamBlock[]);
      if (q) return q;
    }
  }
  return "";
}
