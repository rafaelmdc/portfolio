import Link from "next/link";
import { ViewTransition } from "react";
import type { ProjectDetail, ProjectListItem } from "@/lib/types";
import type { SiteText } from "@/lib/text-defaults";
import { fill } from "@/lib/text-defaults";
import StreamField from "@/components/streamfield/StreamField";
import AsciiImage from "@/components/term/AsciiImage";
import Badge from "@/components/term/Badge";
import Typed from "@/components/term/Typed";
import CoverVideo from "@/components/work/CoverVideo";

function Fact({ label, html }: { label: string; html: string }) {
  if (!html) return null;
  return (
    <div className="trio-col">
      <span className="meta trio-label">{label}</span>
      <div className="rich" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

/** A project's case study (board `Case2`), shared by the live page and the CMS
    preview. Every word that is not page content comes from `t`. */
export default function ProjectView({
  project,
  related,
  t,
}: {
  project: ProjectDetail;
  related?: ProjectListItem[];
  t: SiteText;
}) {
  const slug = project.meta.slug;
  const cover = project.cover_image ?? project.cover_thumb;
  const video = project.cover_video;
  const badges = project.badges ?? [];
  const stack = project.tech_list.length ? project.tech_list : project.tag_names;
  const status = [project.status, project.status_note].filter(Boolean).join(" · ");
  const meta: [string, string][] = [
    [t.case_label_role, project.role ?? ""],
    [t.case_label_status, status],
    [t.case_label_stack, stack.join(", ")],
  ];
  const facts = project.problem || project.approach || project.outcome;

  return (
    <main className="home case">
      <header className="wrap case-head">
        <Link href="/portfolio" className="prompt">
          {fill(t.case_cmd, { slug })}
        </Link>
        <Typed as="h1" className="t-hero case-title" text={project.title} />
        {project.subtitle ? <p className="t-lede case-lede">{project.subtitle}</p> : null}
        {project.status || badges.length ? (
          <div className="case-badges">
            {project.status ? <Badge k={t.case_badge_status} v={project.status} /> : null}
            {badges.map((b) => (
              <span key={`${b.key}-${b.value}`} className={`badge${b.planned ? " planned" : ""}`}>
                <span>{b.key}</span>
                <span>{b.value}</span>
              </span>
            ))}
          </div>
        ) : null}
        {project.result_metric ? (
          <p className="case-result">
            <span className="pk">{t.case_result}</span> {project.result_metric}
          </p>
        ) : null}
        {meta.some(([, v]) => v) ? (
          <div className="case-meta d-only">
            {meta.map(([k, v]) =>
              v ? (
                <span key={k} className="meta">
                  <b>{k}</b> · {v}
                </span>
              ) : null,
            )}
          </div>
        ) : null}
      </header>

      <section className="wrap case-fig">
        <figure>
          <ViewTransition name={`cover-${slug}`}>
            <div className="case-hero">
              {video?.url ? (
                <CoverVideo src={video.url} mime={video.mime} poster={cover?.url} label={cover?.alt || project.title} />
              ) : (
                <AsciiImage
                  src={cover?.url}
                  lqip={project.cover_lqip?.url}
                  alt={cover?.alt || project.title}
                  width={cover?.width || 1600}
                  height={cover?.height || 1000}
                />
              )}
              {video?.url && project.cover_video_label ? (
                <span className="case-chip">▶ {project.cover_video_label}</span>
              ) : null}
            </div>
          </ViewTransition>
          {project.card_caption ? <figcaption className="meta">{project.card_caption}</figcaption> : null}
        </figure>
      </section>

      {facts ? (
        <section className="wrap case-facts">
          <div className="trio card">
            <Fact label={t.case_problem} html={project.problem} />
            <Fact label={t.case_built} html={project.approach} />
            <Fact label={t.case_outcome} html={project.outcome} />
          </div>
        </section>
      ) : null}

      {project.body.length > 0 ? (
        <section className="wrap w-narrow case-body">
          <article className="prose">
            <StreamField blocks={project.body} text={t} />
          </article>
        </section>
      ) : null}

      <section className="wrap w-narrow case-end">
        <div className="case-cmds">
          {project.github_url ? (
            <a className="btn" href={project.github_url} target="_blank" rel="noopener noreferrer">
              {fill(t.case_clone, { slug })}
            </a>
          ) : null}
          {project.external_url ? (
            <a className="btn-ghost" href={project.external_url} target="_blank" rel="noopener noreferrer">
              {t.case_live}
            </a>
          ) : null}
          <Link className="btn-ghost" href="/portfolio">
            {t.case_back}
          </Link>
        </div>
      </section>

      {related && related.length > 0 ? (
        <section className="sec related" aria-label={t.case_related}>
          <div className="wrap">
            <p className="meta related-label">{t.case_related}</p>
            <div className="g3 swipe">
              {related.map((r) => (
                <Link key={r.id} href={`/portfolio/${r.meta.slug}`} className="card lift">
                  <ViewTransition name={`cover-${r.meta.slug}`}>
                    <div className="card-img">
                      <AsciiImage
                        src={r.card_thumb?.url}
                        lqip={r.card_lqip?.url}
                        alt={r.card_thumb?.alt || r.title}
                        width={r.card_thumb?.width || 1600}
                        height={r.card_thumb?.height || 900}
                      />
                    </div>
                  </ViewTransition>
                  <p className="related-title">{r.title}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
