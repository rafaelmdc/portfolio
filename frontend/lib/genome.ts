import type { ProjectListItem, SiteBundle } from "@/lib/types";
import { TEXT_DEFAULTS } from "@/lib/text-defaults";

export type Feature = {
  label: string;
  info: string;
  start: number;
  end: number | null;
  href?: string;
};

export type Track = {
  name: "education" | "research" | "awards" | "projects";
  color: string;
  features: Feature[];
};

export type LaidFeature = Feature & { x: string; w: string; lane: number; /** label left */ lx: string; /** label max-width */ lw: string };
export type LaidTrack = Omit<Track, "features"> & { features: LaidFeature[]; lanes: number };

const MIN_W = 0.6;
const pct = (n: number) => `${Number(n.toFixed(3))}%`;

/** ISO date -> year + dayOfYear / daysInYear (2025-04-01 -> ~2025.25). */
export function fractionalYear(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const start = Date.UTC(y, 0, 1);
  const day = (Date.UTC(y, m - 1, d) - start) / 86_400_000;
  const days = (Date.UTC(y + 1, 0, 1) - start) / 86_400_000;
  return y + day / days;
}

/** A feature's label sits under its bar. Lane packing reserves each feature's
    whole footprint — the bar plus its label — so labels on one lane never print
    over each other. A label that would run past the right edge (a project that
    started recently sits near "now") shifts left so it ends at the edge and shows
    in full. Footprints are packed by their left edge into the first lane that is
    free there, which gives the fewest lanes possible for intervals. Labels longer
    than `LABEL_MAX_CHARS` end in an ellipsis; the full text is the button's name
    and shows in the selection line. Sized for the desktop track (≈930px wide,
    11px JetBrains Mono at 0.6em per character); the phone layout is a list and
    never packs lanes. */
export const LABEL_TRACK_PX = 930;
const LABEL_CHAR_PX = 6.6;
const LABEL_GAP_PX = 16;
const LABEL_MAX_CHARS = 26;
/** Projects cluster in the last few years and have long titles; shorter labels
    there keep the track to a few lanes. The full title shows on hover. */
const LABEL_MAX_CHARS_BY_TRACK: Partial<Record<Track["name"], number>> = { projects: 16 };

export function layoutTracks(
  tracks: Track[],
  now: number,
  trackPx: number = LABEL_TRACK_PX,
): { from: number; to: number; tracks: LaidTrack[] } {
  const kept = tracks.filter((t) => t.features.length > 0);
  const starts = kept.flatMap((t) => t.features.map((f) => f.start));
  const from = starts.length ? Math.min(...starts) : now;
  const to = now;
  const span = Math.max(to - from, 1e-6);
  const clamp = (v: number) => Math.min(Math.max(v, from), to);
  const gap = (LABEL_GAP_PX / trackPx) * 100;
  const laid = kept.map((t) => {
    // Geometry first, in % of the track.
    const placed = t.features.map((f) => {
      const end = f.end ?? now;
      const cs = clamp(f.start);
      const ce = clamp(end);
      const x = Math.min(((cs - from) / span) * 100, 100 - MIN_W);
      const w = Math.min(Math.max(((ce - cs) / span) * 100, MIN_W), 100 - x);
      const labelPx = Math.min(Array.from(f.label).length, LABEL_MAX_CHARS_BY_TRACK[t.name] ?? LABEL_MAX_CHARS) * LABEL_CHAR_PX + 4;
      const lw = Math.min((labelPx / trackPx) * 100, 100);
      const lx = Math.max(0, Math.min(x, 100 - lw));
      return { f, x, w, lx, lw, left: Math.min(x, lx), right: Math.max(x + w, lx + lw + gap) };
    });
    // Then lanes: by left edge, first lane already free at that point.
    const order = [...placed].sort((a, b) => a.left - b.left || a.f.start - b.f.start);
    const laneEnds: number[] = [];
    const laneOf = new Map<(typeof placed)[number], number>();
    for (const p of order) {
      let lane = laneEnds.findIndex((e) => e <= p.left + 1e-9);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = p.right;
      laneOf.set(p, lane);
    }
    const features = [...placed]
      .sort((a, b) => a.f.start - b.f.start)
      .map((p) => ({ ...p.f, x: pct(p.x), w: pct(p.w), lane: laneOf.get(p)!, lx: pct(p.lx), lw: pct(p.lw) }));
    return { ...t, features, lanes: Math.max(laneEnds.length, 1) };
  });
  return { from, to, tracks: laid };
}

/** Year-axis ticks, using the same guarded span as layoutTracks. */
export function axisTicks(from: number, to: number): { y: number; x: string }[] {
  const span = Math.max(to - from, 1e-6);
  const first = Math.ceil(from);
  const last = Math.floor(to);
  const step = Math.max(1, Math.ceil((last - first + 1) / 10));
  const out: { y: number; x: string }[] = [];
  for (let y = first; y <= last; y += step) out.push({ y, x: pct(((y - from) / span) * 100) });
  return out;
}

export const TRACK_COLORS: Record<Track["name"], string> = {
  education: "var(--nC)",
  research: "var(--nA)",
  awards: "var(--nG)",
  projects: "var(--primary)",
};

const dot = (...p: (string | undefined)[]) => p.filter(Boolean).join(" · ");

/** Site bundle + projects -> the four tracks. Undated projects / yearless awards are left out. */
export function buildTracks(
  bundle: Pick<SiteBundle, "education" | "experience" | "awards">,
  projects: ProjectListItem[],
): Track[] {
  return [
    {
      name: "education",
      color: TRACK_COLORS.education,
      features: bundle.education.map((e) => ({
        label: e.short_label || e.title,
        info: dot(e.title, e.institution),
        start: e.start_year,
        end: e.end_year,
      })),
    },
    {
      name: "research",
      color: TRACK_COLORS.research,
      features: bundle.experience.map((e) => ({
        label: e.short_label || e.company,
        info: dot(e.role, e.company),
        start: e.start_year,
        end: e.end_year,
      })),
    },
    {
      name: "awards",
      color: TRACK_COLORS.awards,
      features: bundle.awards
        .filter((a) => a.year != null)
        .map((a) => ({ label: a.title, info: dot(a.issuer), start: a.year!, end: a.year! })),
    },
    {
      name: "projects",
      color: TRACK_COLORS.projects,
      features: projects
        .filter((p) => p.date)
        .map((p) => ({
          label: p.title,
          info: dot(p.subtitle),
          start: fractionalYear(p.date!),
          end: p.end_date ? fractionalYear(p.end_date) : null,
          href: `/portfolio/${p.meta.slug}`,
        })),
    },
  ];
}

export const spanLabel = (f: Feature, present: string = TEXT_DEFAULTS.genome_present): string => {
  const a = Math.floor(f.start);
  if (f.end === f.start) return String(a);
  if (f.end == null) return `${a}–${present}`;
  const b = Math.floor(f.end);
  return a === b ? String(a) : `${a}–${b}`;
};
