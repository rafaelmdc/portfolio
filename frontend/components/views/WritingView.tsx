"use client";

import Link from "next/link";
import { useState } from "react";
import type { BlogListItem, SiteBundle } from "@/lib/types";
import { fill, type SiteText } from "@/lib/text-defaults";
import { shortHash } from "@/lib/hash";
import { postMeta } from "@/lib/home";
import { KIND_COLOR, filterPosts, groupByYear, isKind, kindLabel, monthYear, topicsOf, type Kind } from "@/lib/writing";
import Typed from "@/components/term/Typed";
import AsciiImage from "@/components/term/AsciiImage";
import Win from "@/components/term/Win";
import Minimap from "@/components/term/Minimap";
import PageBar from "@/components/term/PageBar";

function KindTag({ kind, t }: { kind: string | undefined; t: SiteText }) {
  if (!isKind(kind)) return null;
  return (
    <span className="ktag" style={{ color: KIND_COLOR[kind] }}>
      {kindLabel(kind, t)}
    </span>
  );
}

/** The Writing index (board `Writing2`): the `git log` prompt, the CMS title,
    the featured essay, the kind filter and the year-grouped rows, with the Now
    note, the feed link and the topics in the margin. `kind` is the filter from
    the URL; the chips set it optimistically and replace the URL, so a filtered
    list can be linked. */
export default function WritingView({
  posts,
  kind,
  featured,
  quote,
  now,
  t,
}: {
  posts: BlogListItem[];
  kind: Kind | "";
  featured: BlogListItem | null;
  /** The featured post's first pull quote ("" for none). */
  quote: string;
  now: SiteBundle["now"] | null;
  t: SiteText;
}) {
  const [active, setActive] = useState<Kind | "">(kind);

  const shown = filterPosts(posts, active);
  const years = groupByYear(shown);
  const topics = topicsOf(posts);
  const count = fill(shown.length === 1 ? t.writing_count_one : t.writing_count, { n: String(shown.length) });
  const filters: [Kind | "", string][] = [
    ["", t.writing_filter_all],
    ["essay", t.writing_filter_essay],
    ["til", t.writing_filter_til],
    ["field-note", t.writing_filter_field_note],
  ];
  const nowWhen = monthYear(now?.updated, t.date_months);
  const featImg = featured ? featured.hero_thumb ?? featured.card_thumb : null;

  function pick(key: Kind | "") {
    setActive(key);
    // Local filter + history.replaceState: linkable, but no server round trip
    // or page transition (router.replace made the list flash).
    const next = new URLSearchParams(window.location.search);
    if (key) next.set("kind", key);
    else next.delete("kind");
    const qs = next.toString();
    window.history.replaceState(null, "", qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }

  return (
    <main className="home writing">
      <header className="wrap write-head">
        <p className="prompt">{t.writing_cmd}</p>
        <Typed as="h1" className="t-title" text={t.writing_title} highlight={t.writing_highlight || undefined} />
        {t.writing_lede ? <p className="t-lede">{t.writing_lede}</p> : null}
      </header>

      {featured ? (
        <section className="wrap write-featured">
          <Link
            href={`/blog/${featured.meta.slug}`}
            className={`card lift feat-card${featImg || quote ? " has-quote" : ""}`}
          >
            {/* The left panel: the post's hero image, else its card image, else its pull quote. */}
            {featImg ? (
              // The image sits in a window, like the portrait on Home: framed, not bled.
              <div className="feat-img d-only">
                <Win title={`${featured.meta.slug}.png`} aside={<span className="meta">{featImg.width || 600} × {featImg.height || 400}</span>}>
                  <AsciiImage
                    src={featImg.url}
                    lqip={featured.hero_thumb ? undefined : featured.card_lqip?.url}
                    alt={featImg.alt || ""}
                    width={featImg.width || 600}
                    height={featImg.height || 400}
                  />
                </Win>
              </div>
            ) : quote ? (
              <div className="feat-quote d-only">
                <span className="meta">{t.writing_featured_label}</span>
                <p>“{quote}”</p>
              </div>
            ) : null}
            <div className="feat-body">
              {featImg ? <span className="eyebrow feat-eyebrow">{t.writing_featured_label}</span> : null}
              <KindTag kind={featured.kind} t={t} />
              <Typed as="h2" className="t-section" text={featured.title} />
              {featured.intro ? <p className="t-small feat-dek">{featured.intro}</p> : null}
              <span className="meta">{postMeta(featured.date, featured.reading_time_minutes, t.date_months, t.date_minutes)}</span>
            </div>
          </Link>
        </section>
      ) : null}

      <section className="wrap write-list">
        <div className="doc">
          <div>
            <div className="write-filters" role="group" aria-label={t.writing_filter_aria}>
              {filters.map(([key, label]) => (
                <button
                  key={key || ":all"}
                  type="button"
                  className={`pill${active === key ? " on" : ""}`}
                  aria-pressed={active === key}
                  onClick={() => pick(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            {years.map((y) => (
              <div key={y.year} className="write-year">
                <h2 id={`y-${y.year}`} className="meta write-year-h">
                  <span style={{ color: "var(--nG)" }}>{t.writing_year_tag}</span> v{y.year}
                </h2>
                {y.posts.map((p) => {
                  const thumb = p.card_thumb || p.hero_thumb;
                  return (
                    <Link key={p.id} href={`/blog/${p.meta.slug}`} className="wrow">
                      <div className="gthumb">
                        <AsciiImage
                          src={thumb?.url}
                          lqip={p.card_lqip?.url}
                          alt={thumb?.alt || p.title}
                          width={thumb?.width || 1600}
                          height={thumb?.height || 1000}
                        />
                      </div>
                      <span className="wrow-t">
                        <span className="wrow-title">{p.title}</span>
                        {p.intro ? <span className="t-small">{p.intro}</span> : null}
                        <span className="wrow-m">
                          <KindTag kind={p.kind} t={t} />
                          <span className="meta">
                            <span style={{ color: "var(--nG)" }}>{shortHash(p.id)}</span>
                            {" · "}
                            {postMeta(p.date, p.reading_time_minutes, t.date_months, t.date_minutes)}
                          </span>
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            ))}

            {shown.length === 0 ? (
              <div className="write-empty">
                <p className="prompt">
                  {posts.length === 0
                    ? t.writing_empty
                    : fill(t.writing_empty_kind, { kind: kindLabel(active || undefined, t) || t.writing_filter_all })}
                </p>
                {posts.length > 0 && active ? (
                  <p>
                    <button type="button" className="cite" onClick={() => pick("")}>{t.writing_filter_all}</button>
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <aside className="margin keep-notes write-aside">
            {now ? (
              <div className="card now-card">
                <span className="meta" style={{ color: "var(--primary)" }}>
                  {t.writing_now_heading}
                  {nowWhen ? ` · ${nowWhen}` : ""}
                </span>
                <p>{now.text}</p>
              </div>
            ) : null}
            {t.writing_feed_note || t.writing_subscribe ? (
              <p className="note">
                {t.writing_feed_note}{" "}
                {t.writing_subscribe ? <a href="/blog/feed.xml">{t.writing_subscribe} →</a> : null}
              </p>
            ) : null}
            {topics.length && t.writing_topics ? (
              <p className="note">
                {t.writing_topics}: {topics.join(" · ")}
              </p>
            ) : null}
          </aside>
        </div>
      </section>

      <div className="mm-rail">
        <Minimap root=".writing" label={t.minimap_label} watch={`${active}|${shown.length}`} />
      </div>
      <PageBar tone="list" mode={t.writing_status_mode} path={t.writing_status_path} meta={fill(t.writing_status_meta, { count })} />
    </main>
  );
}
