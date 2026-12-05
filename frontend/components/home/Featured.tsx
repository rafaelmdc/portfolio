import Link from "next/link";
import type { ProjectListItem } from "@/lib/types";
import ProjectCard from "@/components/work/ProjectCard";
import Typed from "@/components/term/Typed";
import type { SiteText } from "@/lib/text-defaults";

/** Two featured cards (a swipe row on phones), then the rest as a short list. */
export default function Featured({ featured, rest, t }: { featured: ProjectListItem[]; rest: ProjectListItem[]; t: SiteText }) {
  return (
    <section className="sec" id="work" data-home="work">
      <div className="wrap w-wide">
        <p className="eyebrow">{t.home_work_eyebrow}</p>
        <div className="sec-head stack-sm">
          <Typed
            as="h2"
            className="t-section"
            text={t.home_work_title}
            highlight={t.home_work_highlight || undefined}
          />
          <Link href="/portfolio">{t.home_work_link} →</Link>
        </div>
        <div className="g2 swipe">
          {featured.map((p) => (
            <ProjectCard key={p.id} p={p} t={t} />
          ))}
        </div>
        {rest.length ? (
          <div className="biblios">
            {rest.map((r) => (
              <Link key={r.id} href={`/portfolio/${r.meta.slug}`} className="biblio">
                <span className="meta yr">{(r.kind || r.date?.slice(0, 4) || "").toLowerCase()}</span>
                <span className="biblio-t">
                  <span className="biblio-title">{r.title}</span>
                  {r.subtitle ? <span className="t-small">{r.subtitle}</span> : null}
                </span>
                <span className="biblio-c">
                  <span className="cite">[{t.home_work_case}]</span>
                </span>
              </Link>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
