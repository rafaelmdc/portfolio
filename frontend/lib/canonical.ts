import type { Metadata } from "next";

/**
 * `alternates` for a page: its canonical URL (no trailing slash; the site
 * answers both `/blog` and `/blog/`) plus the RSS link. A page's `alternates`
 * replaces the layout's wholesale, so the feed link is repeated here.
 */
export function alternatesFor(path: string): NonNullable<Metadata["alternates"]> {
  return {
    canonical: path,
    types: { "application/rss+xml": "/blog/feed.xml" },
  };
}
