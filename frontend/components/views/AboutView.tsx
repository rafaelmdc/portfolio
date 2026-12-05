import Link from "next/link";
import type { SiteBundle } from "@/lib/types";
import { mediaUrl } from "@/lib/api";
import { fill, textOf } from "@/lib/text-defaults";
import { neofetchRows, sortTimeline, splitSkills, yearsLabel } from "@/lib/about";
import Win from "@/components/term/Win";
import Typed from "@/components/term/Typed";
import AsciiImage from "@/components/term/AsciiImage";

// Decoration, not words: the double helix and the five nucleotide swatches.
const HELIX = ["  A   T", "   \\ /", "    X", "   / \\", "  G   C", "   \\ /", "    X", "   / \\", "  T   A"].join("\n");
const SWATCHES = ["var(--nA)", "var(--nC)", "var(--nG)", "var(--nT)", "var(--primary)"];

type Entry = { title: string; years: string; place: string; text: string };

function Column({ id, title, items }: { id: string; title: string; items: Entry[] }) {
  return (
    <div data-about-col={id}>
      <h3 className="meta tl-head">{`// ${title}`}</h3>
      <ol className="tl">
        {items.map((e, i) => (
          <li key={`${e.title}-${e.years}-${i}`} className="tl-item">
            <span className="tl-dot" aria-hidden="true" />
            <h4 className="t-sub">{e.title}</h4>
            <span className="chip tl-years">{e.years}</span>
            {e.place ? <p className="meta tl-place">{e.place}</p> : null}
            {e.text ? <p className="tl-text">{e.text}</p> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The About page (board `About2` / `AboutPhone2`): the `cat about.md` hero with
    the portrait and neofetch card, the `git log --graph` timeline, skills,
    papers (only with publications), awards and the Uses teaser. Every word is
    CMS content or a Site text field. */
export default function AboutView({ bundle }: { bundle: SiteBundle }) {
  const t = textOf(bundle);
  const { copy, contact, cv, about_extra: extra, images, uses } = bundle;
  const name = ((contact.full_name || t.site_handle).split(/\s+/)[0] || t.site_handle).toLowerCase();
  const vars = { name };
  const photo = images.about_profile;

  const headline = copy.about_intro_headline || copy.about_title;
  const host = fill(t.about_neofetch_host, vars);
  const [hostUser, ...hostRest] = host.split("@");
  const rows = neofetchRows(bundle.neofetch, extra, t);

  const experience: Entry[] = sortTimeline(bundle.experience).map((x) => ({
    title: x.role,
    years: yearsLabel(x.start_year, x.end_year, t),
    place: [x.company, x.location].filter(Boolean).join(" · "),
    text: x.blurb,
  }));
  const education: Entry[] = sortTimeline(bundle.education).map((x) => ({
    title: x.title,
    years: yearsLabel(x.start_year, x.end_year, t),
    place: [x.institution, x.location].filter(Boolean).join(" · "),
    text: x.blurb,
  }));
  const columns = [
    { id: "experience", title: t.about_col_experience, items: experience },
    { id: "education", title: t.about_col_education, items: education },
  ].filter((c) => c.items.length);
  const notes = [t.about_note_1, t.about_note_2, t.about_note_3].filter(Boolean);

  const skills = splitSkills(bundle.skills);
  const groups = [
    { id: "computational", label: t.about_group_computational, color: "var(--c-comp)", items: skills.computational },
    { id: "biology", label: t.about_group_biology, color: "var(--c-bio)", items: skills.biology },
  ].filter((g) => g.items.length);

  const papers = bundle.has_research ? bundle.publications.groups.filter((g) => g.items.length) : [];
  const awards = bundle.awards;
  const mail = contact.show_email && contact.email ? `mailto:${contact.email}` : "";
  const usesBody = uses.intro || t.about_uses_body;

  return (
    <main className="home about">
      <section className="wrap g2 about-hero">
        <div className="about-copy">
          <p className="prompt">{t.about_cmd}</p>
          <Typed as="h1" className="t-title" text={headline} highlight={t.about_highlight || undefined} />
          {copy.about_lead ? <p className="t-lede">{copy.about_lead}</p> : null}
          {copy.about_intro_body ? <p className="t-lede">{copy.about_intro_body}</p> : null}
          {copy.about_quote ? (
            <blockquote className="about-quote">
              <p>{`“${copy.about_quote}”`}</p>
            </blockquote>
          ) : null}
          {(cv.enabled && cv.url && t.about_cv) || (mail && t.about_mail) ? (
            <div className="about-cmds">
              {cv.enabled && cv.url && t.about_cv ? (
                <a className="btn" href={mediaUrl(cv.url)}>{t.about_cv}</a>
              ) : null}
              {mail && t.about_mail ? <a className="btn-ghost" href={mail}>{fill(t.about_mail, vars)}</a> : null}
            </div>
          ) : null}
        </div>

        <div className="about-photo-col">
          <div className="about-photo">
            <AsciiImage
              src={photo?.url}
              lqip={photo?.thumb}
              alt={photo?.alt || contact.full_name || t.site_handle}
              width={photo?.width || 1000}
              height={photo?.height || 1000}
              cols={56}
            />
          </div>
          {t.about_neofetch_title || rows.length ? (
            <Win title={t.about_neofetch_title} className="neofetch">
              <div className="neo-body">
                <pre className="neo-helix" aria-hidden="true">{HELIX}</pre>
                <div className="neo-rows">
                  <span>
                    <span className="k">{hostUser}</span>
                    {hostRest.length ? <>@<span className="k">{hostRest.join("@")}</span></> : null}
                  </span>
                  <span className="c">{"-".repeat(Math.max(host.length, 8))}</span>
                  {rows.map((r) => (
                    <span key={r.key} data-neo-row>
                      <span className="b">{r.key}</span>: <span className="neo-v">{r.value}</span>
                    </span>
                  ))}
                  <span className="neo-swatches" aria-hidden="true">
                    {SWATCHES.map((c) => (
                      <i key={c} style={{ background: c }} />
                    ))}
                  </span>
                </div>
              </div>
            </Win>
          ) : null}
        </div>
      </section>

      {columns.length ? (
        <section className="sec" data-about="history">
          <div className="wrap">
            <h2 className="eyebrow">
              {t.about_history_eyebrow}
              {t.about_history_cmd ? <span style={{ color: "var(--muted)" }}>{` · ${t.about_history_cmd}`}</span> : null}
            </h2>
            <div className="doc">
              <div className="g2 tl-cols">
                {columns.map((c) => (
                  <Column key={c.id} {...c} />
                ))}
              </div>
              {notes.length ? (
                <aside className="margin about-notes">
                  {notes.map((n) => (
                    <p key={n} className="note">{n}</p>
                  ))}
                </aside>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {groups.length ? (
        <section className="sec" data-about="skills">
          <div className="wrap">
            <h2 className="eyebrow">{t.about_skills_eyebrow}</h2>
            <div className="g2 skill-groups">
              {groups.map((g) => (
                <div key={g.id} className="skill-group" data-skill-group={g.id}>
                  <h3 className="t-sub">
                    <span className="skill-dot" style={{ background: g.color }} aria-hidden="true" />
                    {g.label}
                  </h3>
                  <div className="skill-chips">
                    {g.items.map((s, i) => (
                      <span
                        key={`${s.name}-${i}`}
                        className="skill-chip"
                        tabIndex={s.description ? 0 : undefined}
                        aria-describedby={s.description ? `skill-tip-${g.id}-${i}` : undefined}
                      >
                        <span className="skill-name">{s.name}</span>
                        {s.description ? (
                          <span id={`skill-tip-${g.id}-${i}`} role="tooltip" className="skill-tip">
                            {s.description}
                          </span>
                        ) : null}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {papers.length ? (
        <section className="sec" data-about="papers">
          <div className="wrap">
            <h2 className="eyebrow">{t.about_papers_eyebrow}</h2>
            {papers.map((g, gi) => (
              <div key={`${g.label}-${gi}`} className="biblios">
                {papers.length > 1 && g.label ? <h3 className="meta">{`// ${g.label}`}</h3> : null}
                {g.items.map((p, i) => {
                  const href = p.link || p.url;
                  const inner = (
                    <>
                      <span className="meta">{p.year}</span>
                      <span className="biblio-t">
                        <span className="biblio-title">{p.title}</span>
                        <span className="t-small">{[p.authors_display || p.authors, p.venue].filter(Boolean).join(" · ")}</span>
                      </span>
                    </>
                  );
                  return href ? (
                    <a key={`${p.title}-${i}`} className="biblio" href={href}>{inner}</a>
                  ) : (
                    <div key={`${p.title}-${i}`} className="biblio">{inner}</div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="sec">
        <div className="wrap g2 about-end">
          {awards.length ? (
            <div className="card about-awards" data-about="awards">
              {t.about_awards_cmd ? <h2 className="prompt">{t.about_awards_cmd}</h2> : null}
              {awards.map((a, i) => (
                <div key={`${a.title}-${i}`} className="award">
                  <span className="award-t">{a.title}</span>
                  {a.issuer ? <span className="t-small">{a.issuer}</span> : null}
                  {a.description ? <span className="t-small">{a.description}</span> : null}
                </div>
              ))}
            </div>
          ) : null}
          <Link href="/uses" className="card lift about-uses" data-about="uses">
            {t.about_uses_cmd ? <p className="prompt">{t.about_uses_cmd}</p> : null}
            {t.about_uses_title ? <h2 className="t-sub">{t.about_uses_title}</h2> : null}
            {usesBody ? <p className="t-small about-uses-body">{usesBody}</p> : null}
            {t.about_uses_link ? <span className="about-uses-link">{`${t.about_uses_link} →`}</span> : null}
          </Link>
        </div>
      </section>
    </main>
  );
}
