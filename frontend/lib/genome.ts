import type { ProjectListItem, SiteBundle } from "@/lib/types";
import { TEXT_DEFAULTS } from "@/lib/text-defaults";
import { yearMonth } from "@/lib/about";

/** A span's end: the end of its month when one is set, else the year as before. */
const endOf = (year: number, month?: number | null) => (month ? year + month / 12 : year);

export type Feature = {
  label: string;
  info: string;
  start: number;
  end: number | null;
  /** The year the label prints as the end: a span ending in December ends
      at year + 1 on the axis but still reads "…–2022". */
  endYear?: number;
  href?: string;
};

export type Track = {
  name: "education" | "research" | "awards" | "projects";
  color: string;
  features: Feature[];
};

export type LaidFeature = Feature & { x: string; w: string; lane: number; /** label left */ lx: string; /** label max-width */ lw: string; /** label ends at the bar's end */ labelEnd?: boolean };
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
      // Two places the label can sit: from the bar's start rightwards, or
      // ending where the bar ends (reaching left, into the past, which is
      // usually empty: careers crowd towards now).
      const startLx = Math.max(0, Math.min(x, 100 - lw));
      const endLx = Math.max(0, x + w - lw);
      return { f, x, w, lw, startLx, endLx };
    });
    // Lanes: each keeps the spans it already holds; a feature takes the first
    // lane where it fits with either label placement (start preferred).
    // Placed from the present backwards, so a label that would run into what
    // is already on its right can still reach left into the free past.
    const lanes: [number, number][][] = [];
    const fits = (lane: [number, number][], a: number, b: number) => lane.every(([l, r]) => b <= l + 1e-9 || a >= r - 1e-9);
    const placedAt = new Map<(typeof placed)[number], { lane: number; lx: number; end: boolean }>();
    for (const p of [...placed].sort((a, b) => b.x + b.w - (a.x + a.w) || b.f.start - a.f.start)) {
      const options = [
        { lx: p.startLx, end: false },
        { lx: p.endLx, end: true },
      ].map((o) => ({ ...o, a: Math.min(p.x, o.lx), b: Math.max(p.x + p.w, o.lx + p.lw + gap) }));
      let pick: { lane: number; o: (typeof options)[number] } | null = null;
      for (let i = 0; i < lanes.length && !pick; i++) {
        const o = options.find((o) => fits(lanes[i], o.a, o.b));
        if (o) pick = { lane: i, o };
      }
      if (!pick) {
        lanes.push([]);
        pick = { lane: lanes.length - 1, o: options[0] };
      }
      lanes[pick.lane].push([pick.o.a, pick.o.b]);
      placedAt.set(p, { lane: pick.lane, lx: pick.o.lx, end: pick.o.end });
    }
    // Number the lanes by their earliest feature, so the past stays on top.
    const firstStart = lanes.map(() => Infinity);
    for (const [p, at] of placedAt) firstStart[at.lane] = Math.min(firstStart[at.lane], p.f.start);
    const rank = firstStart.map((_, i) => i).sort((a, b) => firstStart[a] - firstStart[b] || a - b);
    const laneNo = new Map(rank.map((lane, i) => [lane, i]));
    const features = [...placed]
      .sort((a, b) => a.f.start - b.f.start)
      .map((p) => {
        const at = placedAt.get(p)!;
        return { ...p.f, x: pct(p.x), w: pct(p.w), lane: laneNo.get(at.lane)!, lx: pct(at.lx), lw: pct(p.lw), labelEnd: at.end };
      });
    return { ...t, features, lanes: Math.max(lanes.length, 1) };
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
        start: yearMonth(e.start_year, e.start_month),
        end: e.end_year === null ? null : endOf(e.end_year, e.end_month),
        endYear: e.end_year ?? undefined,
      })),
    },
    {
      name: "research",
      color: TRACK_COLORS.research,
      features: bundle.experience.map((e) => ({
        label: e.short_label || e.company,
        info: dot(e.role, e.company),
        start: yearMonth(e.start_year, e.start_month),
        end: e.end_year === null ? null : endOf(e.end_year, e.end_month),
        endYear: e.end_year ?? undefined,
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
  const b = Math.max(f.endYear ?? Math.floor(f.end), a);
  return a === b ? String(a) : `${a}–${b}`;
};
