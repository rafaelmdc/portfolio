import Link from "next/link";
import type { BlogDetail } from "@/lib/types";
import { fill, type SiteText } from "@/lib/text-defaults";
import { usedNotes } from "@/lib/footnotes";
import { monthYear } from "@/lib/writing";
import StreamField from "@/components/streamfield/StreamField";
import Typed from "@/components/term/Typed";
import AsciiImage from "@/components/term/AsciiImage";
import Minimap from "@/components/term/Minimap";
import PageBar from "@/components/term/PageBar";
import Sidenotes from "@/components/term/Sidenotes";

export type NavLink = { title: string; slug: string };

/** Presentational blog post (board `Post2`), shared by the live page and the
    CMS preview: the `less` prompt, typed title, meta row, the prose with
    numbered sidenotes in the margin (a `## footnotes` list on phones), the
    older/newer pager and the "part of the story" card. */
export default function BlogPostView({
  post,
  prev,
  next,
  t,
}: {
  post: BlogDetail;
  prev?: NavLink | null;
  next?: NavLink | null;
  t: SiteText;
}) {
  const slug = post.meta?.slug ?? "";
  const notes = post.notes ?? [];
  const used = usedNotes(post.body, notes.length);
  const footnotes = { count: notes.length, label: (n: number) => fill(t.post_note_ref_aria, { n: String(n) }), seen: new Set<number>() };
  const when = monthYear(post.date, t.date_months);
  const minutes = post.reading_time_minutes ? `${post.reading_time_minutes} ${t.date_minutes}` : "";
  const read = [minutes, minutes ? t.post_read : ""].filter(Boolean).join(" ");
  const status = fill(t.post_status_meta, { minutes }).replace(/\s*·\s*$/, "");
  const project = post.related_project;

  return (
    <main className="home post">
      {notes.length > 0 ? (
        // A ref lights its note on hover and on keyboard focus (board v2.12, for any number of notes).
        <style>
          {notes
            .map(
              (_, i) =>
                `.doc:has(.fnref[href="#fn-${i + 1}"]:is(:hover,:focus-visible)) #fn-${i + 1}{color:var(--ink);background:var(--sel)}`,
            )
            .join("")}
        </style>
      ) : null}

      <header className="wrap write-head post-head">
        <div className="post-head-in">
          <Link href="/blog" className="prompt">
            {fill(t.post_cmd, { slug })}
          </Link>
          <Typed as="h1" className="t-title" text={post.title} />
          {post.intro ? <p className="t-lede">{post.intro}</p> : null}
          <div className="post-meta">
            {when ? <span className="meta">{when}</span> : null}
            {read ? <span className="meta">{read}</span> : null}
            {post.tag_names.length ? <span className="meta">{post.tag_names.join(" · ")}</span> : null}
          </div>
        </div>
      </header>

      <section className="wrap post-main">
        <div className="doc">
          <article className="prose post-body">
            {post.hero_image ? (
              <figure className="post-hero">
                <AsciiImage
                  src={post.hero_image.url}
                  lqip={post.hero_lqip?.url}
                  alt={post.hero_image.alt}
                  width={post.hero_image.width}
                  height={post.hero_image.height}
                />
                {post.hero_caption ? <figcaption className="meta">{post.hero_caption}</figcaption> : null}
              </figure>
            ) : null}
            <StreamField blocks={post.body} text={t} notes={footnotes} />
          </article>
          {notes.length > 0 ? (
            <Sidenotes className="margin keep-notes fn post-notes" label={t.post_footnotes}>
              <h2 className="fn-title">{t.post_footnotes}</h2>
              {notes.map((text, i) => (
                <p key={i} id={`fn-${i + 1}`} className="note">
                  {used.has(i + 1) ? (
                    <a href={`#ref-${i + 1}`} className="n" aria-label={fill(t.post_note_back_aria, { n: String(i + 1) })}>
                      {i + 1}
                    </a>
                  ) : (
                    <span className="n">{i + 1}</span>
                  )}
                  {text}
                </p>
              ))}
            </Sidenotes>
          ) : null}
        </div>
      </section>

      {prev || next || project ? (
        <section className="wrap post-end">
          {prev || next ? (
            <nav className="g2 post-pager" aria-label={t.post_nav_aria}>
              {prev ? (
                <Link href={`/blog/${prev.slug}`} className="card lift post-pn" rel="prev">
                  <span className="meta">← {t.post_older}</span>
                  <span className="post-pn-t">{prev.title}</span>
                </Link>
              ) : null}
              {next ? (
                <Link href={`/blog/${next.slug}`} className="card lift post-pn post-pn-next" rel="next">
                  <span className="meta">{t.post_newer} →</span>
                  <span className="post-pn-t">{next.title}</span>
                </Link>
              ) : null}
            </nav>
          ) : null}
          {project ? (
            <div className="card stack-sm post-story">
              <p className="post-story-t">{fill(t.post_story, { project: project.title })}</p>
              {t.post_story_link ? (
                <Link className="btn-ghost" href={`/portfolio/${project.slug}`}>
                  {t.post_story_link}
                </Link>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="mm-rail">
        <Minimap root=".post-body" label={t.minimap_label} />
      </div>
      <PageBar mode={t.post_status_mode} path={fill(t.post_status_path, { slug })} meta={status} />
    </main>
  );
}
