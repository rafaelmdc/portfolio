import Link from "next/link";
import type { ProjectDetail, ProjectListItem } from "@/lib/types";
import AsciiImage from "@/components/term/AsciiImage";
import Badge from "@/components/term/Badge";

const fastaId = (p: ProjectListItem) => p.meta.slug.replace(/-/g, "_").toUpperCase();
const kebab = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The flagship plate: the project's cover beside a FASTA header, badges, the
    one-line pitch and problem / my part / result. The detail fields come from
    `detail` when it could be fetched; without it the plate still renders. */
export default function Flagship({ project, detail }: { project: ProjectListItem; detail: ProjectDetail | null }) {
  const cover = detail?.cover_image ?? project.cover_thumb ?? project.card_thumb;
  const lqip = detail?.cover_image ? detail.cover_lqip : project.cover_thumb ? null : project.card_lqip;
  const href = `/portfolio/${project.meta.slug}`;
  const facts = [
    ["problem", detail?.problem],
    ["my part", detail?.role],
    ["result", detail?.outcome],
  ].filter((f): f is [string, string] => Boolean(f[1]));
  const header = [project.kind && kebab(project.kind), project.status && `status=${project.status}`].filter(Boolean);
  const badges = (detail?.badges ?? []).filter((b) => !b.planned);

  return (
    <section className="sec" id="flagship" data-home="flagship">
      <div className="wrap w-wide">
        <p className="eyebrow">work/flagship</p>
        <div className="plate">
          <div className="plate-fig">
            <AsciiImage
              src={cover?.url}
              lqip={lqip?.url}
              alt={cover?.alt || project.title}
              width={cover?.width || 1600}
              height={cover?.height || 1000}
            />
          </div>
          <div className="plate-body">
            <p className="fasta d-only">
              &gt;<b>{fastaId(project)}</b>
              {header.map((h) => ` | ${h}`)}
            </p>
            <h2 className="t-title">
              <Link href={href} className="plate-link">{project.title}</Link>
            </h2>
            {project.status || badges.length ? (
              <div className="plate-badges d-only">
                {project.status ? <Badge k="status" v={project.status} /> : null}
                {badges.map((b) => (
                  <Badge key={`${b.key}-${b.value}`} k={b.key} v={b.value} />
                ))}
              </div>
            ) : null}
            {project.subtitle ? <p className="plate-lede">{project.subtitle}</p> : null}
            {facts.length ? (
              <div className="plate-facts d-only">
                {facts.map(([k, v]) => (
                  <span key={k} style={{ display: "contents" }}>
                    <span className="meta">{k}</span>
                    <span>{v}</span>
                  </span>
                ))}
              </div>
            ) : null}
            <div className="plate-cites">
              <Link className="cite" href={href}>[case study]</Link>
              {detail?.github_url ? (
                <a className="cite" href={detail.github_url} rel="noopener">[source]</a>
              ) : null}
              {detail?.external_url ? (
                <a className="cite" href={detail.external_url} rel="noopener">[docs]</a>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
