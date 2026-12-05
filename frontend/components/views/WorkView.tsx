"use client";

import Link from "next/link";
import { useState } from "react";
import type { ProjectDetail, ProjectListItem } from "@/lib/types";
import type { SiteText } from "@/lib/text-defaults";
import { fill } from "@/lib/text-defaults";
import { pickWork } from "@/lib/home";
import { categoryChips, filterProjects } from "@/lib/work";
import Typed from "@/components/term/Typed";
import Plate from "@/components/work/Plate";
import ProjectCard from "@/components/work/ProjectCard";

type View = "grid" | "list";

/** The Work index (board `Work2`): the `ls ~/work` prompt, the CMS title, the
    category chips, the flagship plate and the grid. `category` is the active
    filter from the URL (already validated, "" for all). The chips set it
    optimistically and replace the URL, so a filtered view can be linked. */
export default function WorkView({
  projects,
  category,
  plateDetail,
  t,
}: {
  projects: ProjectListItem[];
  category: string;
  plateDetail: ProjectDetail | null;
  t: SiteText;
}) {
  const [active, setActive] = useState(category);
  const [view, setView] = useState<View>("grid");

  const chips = categoryChips(projects);
  const shown = filterProjects(projects, active);
  // The plate is the flagship of the whole list, shown while it matches the filter.
  const flagship = pickWork(projects).flagship;
  const plate = flagship && shown.includes(flagship) ? flagship : null;
  const rest = shown.filter((p) => p !== plate);
  const n = String(shown.length);
  const count = fill(shown.length === 1 ? t.work_count_one : t.work_count, { n });

  function pick(key: string) {
    setActive(key);
    // Local filter + history.replaceState: linkable, but no server round trip
    // or page transition (router.replace made the list flash).
    const next = new URLSearchParams(window.location.search);
    if (key) next.set("category", key);
    else next.delete("category");
    const qs = next.toString();
    window.history.replaceState(null, "", qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }

  return (
    <main className="home work">
      <header className="wrap w-wide doc work-head">
        <div className="work-head-main">
          <p className="prompt">
            {t.work_cmd} <span style={{ color: "var(--ink)" }}>→ {count}</span>
          </p>
          <Typed as="h1" className="t-title" text={t.work_title} highlight={t.work_highlight || undefined} />
          {t.work_lede ? <p className="t-lede">{t.work_lede}</p> : null}
        </div>
        <div className="margin work-margin">
          {t.work_note_1 ? <p className="note">{fill(t.work_note_1, { n: String(projects.length) })}</p> : null}
          {t.work_note_2 ? <p className="note">{t.work_note_2}</p> : null}
        </div>
      </header>

      <section className="wrap w-wide work-filters">
        <div className="stack-sm work-filter-row">
          <div className="work-chips" role="group" aria-label={t.work_filter_aria}>
            {["", ...chips].map((key) => (
              <button
                key={key || ":all"}
                type="button"
                className={`pill${active === key ? " on" : ""}`}
                aria-pressed={active === key}
                onClick={() => pick(key)}
              >
                --{key || t.work_filter_all}
              </button>
            ))}
          </div>
          <div className="d-only work-view" role="group" aria-label={t.work_view_aria}>
            <span className="meta" style={{ marginRight: 6 }}>{count}</span>
            {(["grid", "list"] as const).map((v) => (
              <button key={v} type="button" className={`pill${view === v ? " on" : ""}`} aria-pressed={view === v} onClick={() => setView(v)}>
                {v === "grid" ? t.work_view_grid : t.work_view_list}
              </button>
            ))}
          </div>
        </div>
      </section>

      {plate ? <Plate project={plate} detail={plateDetail?.id === plate.id ? plateDetail : null} t={t} /> : null}

      <section className="wrap w-wide work-list">
        {shown.length === 0 ? (
          <div className="work-empty">
            <p className="prompt">
              {fill(t.work_empty, { category: active || t.work_filter_all })}
            </p>
            {active ? (
              <p>
                <button type="button" className="cite" onClick={() => pick("")}>--{t.work_filter_all}</button>
              </p>
            ) : null}
          </div>
        ) : view === "grid" || rest.length === 0 ? (
          rest.length ? (
            <div className="g3 rows work-grid">
              {rest.map((p) => (
                <ProjectCard key={p.id} p={p} t={t} tags work />
              ))}
            </div>
          ) : null
        ) : (
          <div>
            {rest.map((p, i) => (
              <Link key={p.id} href={`/portfolio/${p.meta.slug}`} className="biblio">
                <span className="meta yr">[{i + 1}]</span>
                <span className="biblio-t">
                  <span className="biblio-title">{p.title}</span>
                  {p.subtitle ? <span className="t-small">{p.subtitle}</span> : null}
                  <span className="meta">{[p.kind, p.tag_names.join(", ")].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="biblio-c">
                  <span className="cite">[{t.work_case_short}]</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
