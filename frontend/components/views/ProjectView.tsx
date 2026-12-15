import Link from "next/link";
import { ViewTransition } from "react";
import type { ProjectDetail, ProjectListItem } from "@/lib/types";
import type { SiteText } from "@/lib/text-defaults";
import { fill } from "@/lib/text-defaults";
import StreamField from "@/components/streamfield/StreamField";
import AsciiImage from "@/components/term/AsciiImage";
import Minimap from "@/components/term/Minimap";
import PageBar from "@/components/term/PageBar";
import Typed from "@/components/term/Typed";
import CoverVideo from "@/components/work/CoverVideo";

function Fact({ label, html, stage }: { label: string; html: string; stage: string }) {
  if (!html) return null;
  return (
    <div className="trio-col" style={{ "--stage": `var(${stage})` } as React.CSSProperties}>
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
  const front: [string, string, boolean][] = (
    [
      [t.case_label_status, status, false],
      [t.case_label_role, project.role ?? "", false],
      [t.case_label_stack, stack.join(", "), false],
      ...badges.map((b): [string, string, boolean] => [b.key, b.value, b.planned]),
      [t.case_result, project.result_metric ?? "", false],
    ] as [string, string, boolean][]
  ).filter(([, v]) => v);
  // Each fact keeps its own pipeline-stage colour, whichever columns are shown.
  const facts: [string, string, string][] = (
    [
      [t.case_problem, project.problem, "--nC"],
      [t.case_built, project.approach, "--nA"],
      [t.case_outcome, project.outcome, "--nG"],
    ] as [string, string, string][]
  ).filter(([, html]) => html);

  return (
    <main className="home case">
      <header className="wrap case-head">
        <p className="case-nav">
          <Link href="/portfolio" className="case-back">[ {t.case_back} ]</Link>
          <Link href="/portfolio" className="prompt">
            {fill(t.case_cmd, { slug })}
          </Link>
        </p>
      </header>

      {/* The README and the cover side by side, as two panes of one tmux window. */}
      <section className="wrap case-fig">
        <div className="win case-win">
          <div className="case-tabs" aria-hidden="true">
            <span className="case-sess">{slug}</span>
            <span className="case-tab on">0:{t.case_tab_readme}*</span>
            <span className="case-tab">1:{t.case_tab_figure}</span>
            {project.status ? <span className="case-tabs-r">{project.status}</span> : null}
          </div>
          <div className="case-panes">
            <div className="case-pane case-intro">
              <Typed as="h1" className="t-hero case-title" text={project.title} />
              {project.subtitle ? <p className="t-lede case-lede">{project.subtitle}</p> : null}
              {front.length ? (
                // README front matter: every fact about the project in one key: value list.
                <dl className="case-front">
                  {front.map(([k, v, planned], i) => (
                    <div key={`${k}-${i}`} className={planned ? "planned" : undefined}>
                      <dt>{k}</dt>
                      <dd>
                        {v}
                        {planned && t.case_planned ? <span className="fm-planned">{t.case_planned}</span> : null}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {project.github_url || project.external_url ? (
                // The project's source and live links, beside what it is.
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
                </div>
              ) : null}
            </div>
            <figure className="case-pane case-figure">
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
          </div>
        </div>
      </section>

      {facts.length ? (
        <section className="wrap case-facts">
          {/* Only the columns that have text, so an empty one leaves no gap. */}
          <div className="trio" data-cols={facts.length} style={{ "--cols": facts.length } as React.CSSProperties}>
            {facts.map(([label, html, stage]) => (
              <Fact key={label} label={label} html={html} stage={stage} />
            ))}
          </div>
        </section>
      ) : null}

      {project.body.length > 0 ? (
        <section className="wrap case-body">
          <article className="prose">
            <StreamField blocks={project.body} text={t} />
          </article>
        </section>
      ) : null}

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
      <div className="mm-rail">
        <Minimap root=".case" label={t.minimap_label} />
      </div>
      <PageBar mode={t.case_status_mode} path={fill(t.case_status_path, { slug })} meta={project.status || undefined} />
    </main>
  );
}
