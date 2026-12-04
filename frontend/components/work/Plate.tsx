import Link from "next/link";
import { ViewTransition } from "react";
import type { ProjectDetail, ProjectListItem } from "@/lib/types";
import AsciiImage from "@/components/term/AsciiImage";
import type { SiteText } from "@/lib/text-defaults";
import { fastaId } from "@/lib/work";

const kebab = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The Work index's flagship plate: cover, FASTA header, title, one-line pitch,
    stack and the `[case study]` / `[source]` citations. `detail` (the full page)
    adds the source link and the larger cover; without it the plate still renders. */
export default function Plate({ project, detail, t }: { project: ProjectListItem; detail: ProjectDetail | null; t: SiteText }) {
  const cover = detail?.cover_image ?? project.cover_thumb ?? project.card_thumb;
  const lqip = detail?.cover_image ? detail.cover_lqip : project.cover_thumb ? null : project.card_lqip;
  const href = `/portfolio/${project.meta.slug}`;
  const header = [project.kind && kebab(project.kind), project.status && `${t.case_badge_status}=${project.status}`].filter(Boolean);
  const stack = (detail?.tech_list?.length ? detail.tech_list : project.tag_names).join(" · ");
  return (
    <section className="wrap w-wide work-plate-wrap">
      <div className="card lift plate work-plate">
        <ViewTransition name={`cover-${project.meta.slug}`}>
          <div className="plate-fig">
            <AsciiImage
              src={cover?.url}
              lqip={lqip?.url}
              alt={cover?.alt || project.title}
              width={cover?.width || 1600}
              height={cover?.height || 1000}
            />
          </div>
        </ViewTransition>
        <div className="plate-body">
          <p className="fasta">
            &gt;<b>{fastaId(project)}</b>
            {header.map((h) => ` | ${h}`)}
          </p>
          <h2 className="t-section">
            <Link href={href} className="plate-link">{project.title}</Link>
          </h2>
          {project.subtitle ? <p className="plate-lede">{project.subtitle}</p> : null}
          {stack ? <p className="meta d-only">{stack}</p> : null}
          <div className="plate-cites">
            <Link className="cite" href={href}>[{t.work_case}]</Link>
            {detail?.github_url ? (
              <a className="cite" href={detail.github_url} rel="noopener">[{t.work_source}]</a>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
