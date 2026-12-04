import Link from "next/link";
import { ViewTransition } from "react";
import type { ProjectListItem } from "@/lib/types";
import AsciiImage from "@/components/term/AsciiImage";
import type { SiteText } from "@/lib/text-defaults";
import { catKey, fastaId } from "@/lib/work";

/** A project card: cover, FASTA header, title, tags and the README preview.
    The cover carries the `cover-<slug>` view-transition name, so it morphs into
    the case study's hero. `tags` shows the tag chips on desktop too (Work);
    Home leaves them to phones, where the README preview is hidden. */
export default function ProjectCard({ p, t, tags = false, work = false }: { p: ProjectListItem; t: SiteText; tags?: boolean; work?: boolean }) {
  const img = p.card_thumb;
  return (
    <Link
      href={`/portfolio/${p.meta.slug}`}
      className="card lift"
      {...(work ? { "data-work-card": "", "data-category": catKey(p.category) } : {})}
    >
      <ViewTransition name={`cover-${p.meta.slug}`}>
        <div className="card-img">
          <AsciiImage
            src={img?.url}
            lqip={p.card_lqip?.url}
            alt={img?.alt || p.title}
            width={img?.width || 1600}
            height={img?.height || 900}
          />
        </div>
      </ViewTransition>
      {p.card_caption ? <p className="card-cap meta">{p.card_caption}</p> : null}
      <div className="card-body">
        <p className="fasta">
          &gt;<b>{fastaId(p)}</b>
          {p.kind ? ` | ${p.kind.toLowerCase()}` : ""}
        </p>
        <h3 className="t-sub">{p.title}</h3>
        {p.tag_names.length ? (
          <p className={`card-tags${tags ? "" : " m-only"}`}>
            {p.tag_names.map((tag) => (
              <span key={tag} className="chip">{tag}</span>
            ))}
          </p>
        ) : null}
      </div>
      <div className="prev readme">
        <span className="l">
          <span className="pp">$</span> {t.home_work_cmd}
        </span>
        {p.subtitle ? <span className="l pd">{p.subtitle}</span> : null}
        {p.tag_names.length ? (
          <span className="l">
            <span className="pk">{t.home_work_stack}</span> {p.tag_names.join(" · ")}
          </span>
        ) : null}
      </div>
    </Link>
  );
}
