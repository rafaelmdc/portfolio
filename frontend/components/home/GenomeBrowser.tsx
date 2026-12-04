"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { axisTicks, layoutTracks, spanLabel, type LaidFeature, type Track } from "@/lib/genome";

const LANE_H = 44;

/** The career as a genome browser: lanes of coloured features over a year axis.
    Desktop shows lanes; phone (<=640px) shows a vertical list without projects.
    All text is in the server HTML; selection only changes the info line. */
export default function GenomeBrowser({
  tracks,
  now,
  handle = "rafael.v2026",
}: {
  tracks: Track[];
  /** Current fractional year, computed by the caller. */
  now: number;
  handle?: string;
}) {
  const { from, to, tracks: laid } = useMemo(() => layoutTracks(tracks, now), [tracks, now]);
  const [sel, setSel] = useState<{ f: LaidFeature; color: string } | null>(null);
  const [pressed, setPressed] = useState<LaidFeature | null>(null);
  const uid = useId();
  if (laid.length === 0) return null;

  const ticks = axisTicks(from, to);

  return (
    <>
      <div className="gb d-only" data-testid="genome-desktop">
        <div className="hdr">
          <span>
            <b>{handle}</b> · chrR:{Math.floor(from)}–{Math.floor(to)} · {laid.length} tracks
          </span>
          <span>a career, in a genome browser</span>
        </div>
        <div className="row" style={{ minHeight: 34 }}>
          <div className="lab">year</div>
          <div className="trk">
            {ticks.map((t) => (
              <span key={t.y}>
                <span className="gb-tick" style={{ left: t.x }} />
                <span className="gb-tick-l" style={{ left: t.x }}>{t.y}</span>
              </span>
            ))}
          </div>
        </div>
        {laid.map((t) => (
          <div className="row" key={t.name} style={{ minHeight: 24 + t.lanes * LANE_H }}>
            <div className="lab">
              <span style={{ color: t.color }}>■</span> {t.name}
            </div>
            <div className="trk" style={{ color: t.color }}>
              {t.features.map((f, i) => {
                const did = `${uid}-${t.name}-${i}`;
                const c = 22 + f.lane * LANE_H;
                const picked = pressed === f;
                return (
                  <span className="fg" key={`${f.label}-${f.start}-${f.lane}-${i}`} data-selected={picked || undefined}>
                    <span className="feat" style={{ left: f.x, width: f.w, background: t.color, top: c }} />
                    <span className="flab" style={{ left: f.x, top: c + 10 }}>{f.label}</span>
                    <span id={did} className="sr-only">{spanLabel(f)}{f.info ? ` · ${f.info}` : ""}</span>
                    <button
                      type="button"
                      className="fg-hit"
                      aria-label={f.label}
                      aria-describedby={did}
                      aria-pressed={picked}
                      style={{ left: f.x, width: f.w, top: c - 12 }}
                      onClick={() => { setSel({ f, color: t.color }); setPressed(f); }}
                      onFocus={() => setSel({ f, color: t.color })}
                    />
                  </span>
                );
              })}
            </div>
          </div>
        ))}
        <div className="gb-info" aria-live="polite">
          {sel ? (
            <>
              <span style={{ color: "var(--primary)" }}>▸ {sel.f.label}</span>
              <span style={{ color: "var(--ink)" }}>{spanLabel(sel.f)}</span>
              <span style={{ color: "var(--muted)" }}>{sel.f.info}</span>
              {sel.f.href && <Link href={sel.f.href} style={{ color: "var(--nC)" }}>open →</Link>}
            </>
          ) : (
            <span style={{ color: "var(--muted)" }}>▸ select a feature</span>
          )}
        </div>
      </div>

      <div className="m-only win gbm" data-testid="genome-phone">
        <div className="gbm-track gbm-head">
          <span><b>{handle}</b> · {Math.floor(from)}–{Math.floor(to)}</span>
          <span>career</span>
        </div>
        {laid
          .filter((t) => t.name !== "projects")
          .map((t) => (
            <div className="gbm-track" key={t.name}>
              <div className="gbm-name" style={{ color: t.color }}>■ {t.name}</div>
              {t.features.map((f, i) => (
                <div className="gbm-f" key={`${f.label}-${f.start}-${i}`}>
                  <span className="gbm-span">{spanLabel(f)}</span>
                  <div>
                    <div className="gbm-l">{f.label}</div>
                    <div className="gbm-bar thin">
                      <i style={{ left: f.x, width: f.w, background: t.color }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))}
      </div>
    </>
  );
}
