"use client";

import Link from "next/link";
import { useState } from "react";
import type { Uses } from "@/lib/types";
import { fill, type SiteText } from "@/lib/text-defaults";
import { monthYear } from "@/lib/writing";
import { ALL_KEY, THIS_SITE, countText, itemLit, projectChips, shownCategories } from "@/lib/uses";
import Typed from "@/components/term/Typed";
import Win from "@/components/term/Win";

/** The Uses page (board `Uses2`): one `environment.yml` window. Packages are
    grouped under `# -- heading` comments; the project chips dim the packages a
    project does not use (they stay in the file, so it keeps its shape). The
    chosen project is `?project=` in the URL, so a view can be linked. */
export default function UsesView({ uses, project, t }: { uses: Uses; project: string; t: SiteText }) {
  const [active, setActive] = useState(project);

  const cats = shownCategories(uses.categories);
  const items = cats.flatMap((c) => c.items);
  const chips = projectChips(cats, t);
  const lit = items.filter((i) => itemLit(i, active)).length;
  const label = chips.find((c) => c.key === active)?.label ?? "";
  const count = countText(lit, items.length, label, active, t);
  const updated = monthYear(uses.updated, t.date_months);

  // Filtering is local: the list is already here. The URL is updated with
  // history.replaceState (Next keeps it in sync) so a view stays linkable,
  // without a server round trip or a page transition — which made it flash.
  function pick(key: string) {
    setActive(key);
    const next = new URLSearchParams(window.location.search);
    if (key) next.set("project", key);
    else next.delete("project");
    const qs = next.toString();
    window.history.replaceState(null, "", qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }

  return (
    <main className="home uses">
      <header className="wrap uses-head">
        {t.uses_cmd ? <p className="prompt">{t.uses_cmd}</p> : null}
        {t.uses_title ? <Typed as="h1" className="t-title" text={t.uses_title} highlight={t.uses_highlight || undefined} /> : null}
        {uses.intro ? <p className="t-lede">{uses.intro}</p> : null}
        {updated && t.uses_updated ? <p className="meta uses-updated">{fill(t.uses_updated, { date: updated })}</p> : null}
      </header>

      <section className="wrap uses-body">
        {chips.length ? (
          <div className="uses-filter" role="group" aria-label={t.uses_filter_aria}>
            {/* Spaces between the tokens: the row is justified text, so they stretch. */}
            {t.uses_filter_prompt ? <span className="uf-prompt" aria-hidden="true">$ {t.uses_filter_prompt}</span> : null}{" "}
            {[{ key: "", label: t.uses_filter_all, token: t.uses_filter_all }, ...chips.map((c) => ({ ...c, token: c.key === THIS_SITE ? c.label : c.key }))].map((c) => (
              <button
                key={c.key || ALL_KEY}
                type="button"
                className={`uf-tok${active === c.key ? " on" : ""}`}
                aria-pressed={active === c.key}
                aria-label={c.label}
                onClick={() => pick(c.key)}
              >
                {c.token}
              </button>
            )).flatMap((el, i) => (i ? [" ", el] : [el]))}
          </div>
        ) : null}

        <Win title={t.uses_window_title} aside={<span className="ycount" aria-live="polite">{count}</span>}>
          <div className="yml">
            <div className="yl">
              <span className="k">{t.uses_yml_name_key}</span>: {t.uses_yml_name_value}
            </div>
            <div className="yl">
              <span className="k">{t.uses_yml_channels_key}</span>: [{t.uses_yml_channels_value}]
            </div>
            <div className="yl">
              <span className="k">{t.uses_yml_deps_key}</span>:
            </div>

            {cats.map((cat) => (
              <div key={cat.heading}>
                <div className="yl yg">
                  <span className="c">{`  # ── ${cat.heading} `}</span>
                  <span className="c yrule" aria-hidden="true" style={{ opacity: 0.6 }}>
                    {"─".repeat(Math.max(4, 44 - cat.heading.length))}
                  </span>
                </div>
                {cat.items.map((it, i) => {
                  const used = [...(it.projects ?? []).map((p) => p.title), ...(it.this_site ? [t.uses_this_site] : [])];
                  return (
                    <div key={`${it.name}-${i}`} className={itemLit(it, active) ? "yi" : "yi dim"}>
                      <span className="yn">
                        {"  "}
                        <span className="dash">-</span>{" "}
                        <span className="pk">
                          {it.url ? (
                            <a href={it.url} target="_blank" rel="noopener noreferrer">{it.name}</a>
                          ) : (
                            it.name
                          )}
                        </span>
                      </span>
                      <span className="c yd">{it.detail ? `# ${it.detail}` : ""}</span>
                      <span className="yu">{used.length ? `→ ${used.join(" · ")}` : ""}</span>
                    </div>
                  );
                })}
              </div>
            ))}

            {items.length === 0 && t.uses_empty ? <div className="yl yempty c">{t.uses_empty}</div> : null}
            {items.length > 0 && t.uses_tail_name ? (
              <div className="yl ytail">
                {"  "}
                <span className="s">{`- ${t.uses_tail_name}`}</span>
                {t.uses_tail_detail ? <span className="c">{`  # ${t.uses_tail_detail}`}</span> : null}
              </div>
            ) : null}
          </div>
        </Win>
      </section>

      {t.uses_cta_title || t.uses_cta_button ? (
        <section className="wrap">
          <div className="stack-sm uses-cta">
            {t.uses_cta_title ? <h2 className="t-section">{t.uses_cta_title}</h2> : null}
            {t.uses_cta_button ? <Link className="btn" href="/portfolio">{t.uses_cta_button}</Link> : null}
          </div>
        </section>
      ) : null}
    </main>
  );
}
