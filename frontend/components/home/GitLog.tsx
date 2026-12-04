import Link from "next/link";
import type { BlogListItem } from "@/lib/types";
import { shortHash } from "@/lib/hash";
import { postMeta } from "@/lib/home";
import Typed from "@/components/term/Typed";
import Fortune from "@/components/home/Fortune";
import type { SiteText } from "@/lib/text-defaults";

const KIND_COLOR: Record<string, string> = {
  essay: "var(--nC)",
  til: "var(--nA)",
  "field-note": "var(--nG)",
};

/** Writing as `git log --writing` (latest three posts), with the fortune box in
    the margin. Each half is left out when it has nothing to show. */
export default function GitLog({ posts, fortunes, t }: { posts: BlogListItem[]; fortunes: string[]; t: SiteText }) {
  const fortune = fortunes.length ? <Fortune fortunes={fortunes} t={t} /> : null;
  return (
    <section className="sec" data-home="writing">
      <div className="wrap w-mid">
        <p className="eyebrow">{t.home_writing_eyebrow}</p>
        {posts.length ? (
          <div className="doc">
            <div id="writing">
              <div className="sec-head stack-sm">
                <Typed as="h2" className="t-section" text={t.home_writing_title} />
                <Link href="/blog">{t.home_writing_link} →</Link>
              </div>
              {posts.map((w) => (
                <Link key={w.id} href={`/blog/${w.meta.slug}`} className="glog">
                  <span className="dot" aria-hidden="true" />
                  <span className="h">{shortHash(w.id)}</span>
                  <span className="glog-t">
                    <span className="glog-title">{w.title}</span>
                    {w.kind ? (
                      <span className="ktag" style={{ color: KIND_COLOR[w.kind] ?? "var(--primary)" }}>
                        {w.kind.replace(/-/g, " ")}
                      </span>
                    ) : null}
                  </span>
                  <span className="meta glog-m">{postMeta(w.date, w.reading_time_minutes, t.date_months, t.date_minutes)}</span>
                </Link>
              ))}
            </div>
            {fortune ? <div className="margin">{fortune}</div> : null}
          </div>
        ) : (
          <div className="fortune-solo">{fortune}</div>
        )}
      </div>
    </section>
  );
}
