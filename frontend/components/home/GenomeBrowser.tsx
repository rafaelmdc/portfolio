"use client";

import Link from "next/link";
import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { SiteText } from "@/lib/text-defaults";
import { axisTicks, layoutTracks, spanLabel, type LaidFeature, type Track } from "@/lib/genome";

const LANE_H = 44;

/** The career as a genome browser: lanes of coloured features over a year axis.
    Desktop shows lanes; phone (<=640px) shows a vertical list without projects.
    All text is in the server HTML; selection only changes the info line. */
export default function GenomeBrowser({
  tracks,
  now,
  tx,
}: {
  tracks: Track[];
  /** Current fractional year, computed by the caller. */
  now: number;
  tx: SiteText;
}) {
  const handle = tx.genome_handle;
  const trackName = (n: Track["name"]) => tx[`genome_track_${n}` as const];
  const { from, to, tracks: laid } = useMemo(() => layoutTracks(tracks, now), [tracks, now]);
  const [sel, setSel] = useState<{ f: LaidFeature; color: string } | null>(null);
  // Hover (or focus) previews a feature in the info line; a click pins it, so
  // the line stays put while the pointer moves on. Click the pinned one to unpin.
  const [pressed, setPressed] = useState<{ f: LaidFeature; color: string } | null>(null);
  const uid = useId();
  // One tab stop for the whole browser; arrow keys walk the features
  // (←/→ along time, ↑/↓ across tracks), Home/End jump to the ends.
  const [cursor, setCursor] = useState(0);
  const hits = useRef<(HTMLButtonElement | null)[]>([]);
  if (laid.length === 0) return null;

  const flat = laid.flatMap((t, ti) => t.features.map((f) => ({ ti, f })));
  const indexOf = (f: LaidFeature) => flat.findIndex((e) => e.f === f);
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, k: number) => {
    let next = k;
    if (e.key === "ArrowRight") next = Math.min(k + 1, flat.length - 1);
    else if (e.key === "ArrowLeft") next = Math.max(k - 1, 0);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = flat.length - 1;
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const ti = flat[k].ti + (e.key === "ArrowDown" ? 1 : -1);
      const same = flat.findIndex((x) => x.ti === ti);
      if (same === -1) return;
      next = same;
    } else return;
    e.preventDefault();
    setCursor(next);
    hits.current[next]?.focus();
  };

  const ticks = axisTicks(from, to);

  return (
    <>
      <div className="gb d-only" data-testid="genome-desktop">
        <div className="hdr">
          <span>
            <b>{handle}</b> · {tx.genome_chrom}:{Math.floor(from)}–{Math.floor(to)} · {laid.length} {tx.genome_tracks_label}
          </span>
          {tx.genome_caption ? <span>{tx.genome_caption}</span> : null}
        </div>
        <div className="row" style={{ minHeight: 34 }}>
          <div className="lab">{tx.genome_axis_label}</div>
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
              <span style={{ color: t.color }}>■</span> {trackName(t.name)}
            </div>
            <div className="trk" style={{ color: t.color }}>
              {t.features.map((f, i) => {
                const did = `${uid}-${t.name}-${i}`;
                const k = indexOf(f);
                const c = 22 + f.lane * LANE_H;
                const picked = pressed?.f === f;
                return (
                  <span className="fg" key={`${f.label}-${f.start}-${f.lane}-${i}`} data-selected={picked || undefined}>
                    <span className="feat" style={{ left: f.x, width: f.w, background: t.color, top: c }} />
                    <span
                      className="flab"
                      style={f.labelEnd ? { left: f.lx, top: c + 10, width: f.lw, textAlign: "right" } : { left: f.lx, top: c + 10, maxWidth: f.lw }}
                      aria-hidden="true"
                    >
                      {f.label}
                    </span>
                    <span id={did} className="sr-only">{spanLabel(f, tx.genome_present)}{f.info ? ` · ${f.info}` : ""}</span>
                    <button
                      type="button"
                      className="fg-hit"
                      aria-label={f.label}
                      aria-describedby={did}
                      aria-pressed={picked}
                      tabIndex={k === cursor ? 0 : -1}
                      ref={(el) => {
                        hits.current[k] = el;
                      }}
                      onKeyDown={(e) => onKey(e, k)}
                      style={{ left: f.x, width: f.w, top: c - 12 }}
                      onClick={() => {
                        const next = picked ? null : { f, color: t.color };
                        setPressed(next);
                        setSel(next ?? { f, color: t.color });
                      }}
                      onMouseEnter={() => setSel({ f, color: t.color })}
                      onMouseLeave={() => setSel(pressed)}
                      onFocus={() => {
                        setCursor(k);
                        setSel({ f, color: t.color });
                      }}
                      onBlur={() => setSel(pressed)}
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
              <span style={{ color: "var(--ink)" }}>{spanLabel(sel.f, tx.genome_present)}</span>
              <span style={{ color: "var(--muted)" }}>{sel.f.info}</span>
              {sel.f.href && <Link href={sel.f.href} style={{ color: "var(--nC)" }}>{tx.genome_open} →</Link>}
            </>
          ) : (
            <span style={{ color: "var(--muted)" }}>▸ {tx.genome_select}</span>
          )}
        </div>
      </div>

      <div className="m-only win gbm" data-testid="genome-phone">
        <div className="gbm-track gbm-head">
          <span><b>{handle}</b> · {Math.floor(from)}–{Math.floor(to)}</span>
          <span>{tx.genome_phone_label}</span>
        </div>
        {laid
          .filter((t) => t.name !== "projects")
          .map((t) => (
            <div className="gbm-track" key={t.name}>
              <div className="gbm-name" style={{ color: t.color }}>■ {trackName(t.name)}</div>
              {t.features.map((f, i) => (
                <div className="gbm-f" key={`${f.label}-${f.start}-${i}`}>
                  <span className="gbm-span">{spanLabel(f, tx.genome_present)}</span>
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
