import Link from "next/link";
import type { ProjectListItem } from "@/lib/types";
import AsciiImage from "@/components/term/AsciiImage";
import Typed from "@/components/term/Typed";
import type { SiteText } from "@/lib/text-defaults";

const fastaId = (p: ProjectListItem) => p.meta.slug.replace(/-/g, "_").toUpperCase();

function Card({ p, t }: { p: ProjectListItem; t: SiteText }) {
  const img = p.card_thumb;
  return (
    <Link href={`/portfolio/${p.meta.slug}`} className="card lift">
      <div className="card-img">
        <AsciiImage
          src={img?.url}
          lqip={p.card_lqip?.url}
          alt={img?.alt || p.title}
          width={img?.width || 1600}
          height={img?.height || 900}
        />
      </div>
      {p.card_caption ? <p className="card-cap meta">{p.card_caption}</p> : null}
      <div className="card-body">
        <p className="fasta">
          &gt;<b>{fastaId(p)}</b>
          {p.kind ? ` | ${p.kind.toLowerCase()}` : ""}
        </p>
        <h3 className="t-sub">{p.title}</h3>
        {p.tag_names.length ? (
          <p className="card-tags m-only">
            {p.tag_names.map((t) => (
              <span key={t} className="chip">{t}</span>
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
            <Card key={p.id} p={p} t={t} />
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
