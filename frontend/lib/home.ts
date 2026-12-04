import type { ProjectListItem } from "@/lib/types";
import { TEXT_DEFAULTS } from "@/lib/text-defaults";

/** Newest first; undated projects go last, in their original order. */
function byDate(list: ProjectListItem[]): ProjectListItem[] {
  return list
    .map((p, i) => ({ p, i }))
    .sort((a, b) => {
      if (a.p.date && b.p.date) return a.p.date < b.p.date ? 1 : a.p.date > b.p.date ? -1 : a.i - b.i;
      if (a.p.date) return -1;
      if (b.p.date) return 1;
      return a.i - b.i;
    })
    .map((x) => x.p);
}

const REST = 5;

/** Home's work: the flagship plate (newest flagged project, else the newest),
    the two featured cards (the next two by date) and a short list of the rest.
    The API only returns live pages, so "live" needs no check here. */
export function pickWork(projects: ProjectListItem[]): {
  flagship: ProjectListItem | null;
  featured: ProjectListItem[];
  rest: ProjectListItem[];
} {
  const sorted = byDate(projects);
  const flagship = sorted.find((p) => p.flagship) ?? sorted[0] ?? null;
  const others = sorted.filter((p) => p !== flagship);
  return { flagship, featured: others.slice(0, 2), rest: others.slice(2, 2 + REST) };
}

export type RainColumn = { x: string; color: string; o: string; d: string; dl: string; t: string };

const NUC = "ACGT";
const NUC_COLORS = ["var(--nA)", "var(--nC)", "var(--nG)", "var(--nT)"];

/** The nucleotide rain behind the hero: 34 columns, each 80 random letters
    written twice so the fall loops seamlessly. Seeded (the board's
    Park–Miller generator), so server and client agree. */
export function rainColumns(count = 34): RainColumn[] {
  let h = 3;
  const r = () => (h = (h * 16807) % 2147483647) / 2147483647;
  // The board draws (and discards) a 900-letter strand first; keep the same stream.
  for (let i = 0; i < 900; i++) r();
  return Array.from({ length: count }, (_, i) => {
    const color = NUC_COLORS[i % 4];
    const o = (0.1 + r() * 0.16).toFixed(2);
    const d = `${(14 + r() * 18).toFixed(1)}s`;
    const dl = `-${(r() * 20).toFixed(1)}s`;
    const half = Array.from({ length: 80 }, () => NUC[Math.floor(r() * 4)]).join("");
    return { x: `${((i / count) * 100).toFixed(1)}%`, color, o, d, dl, t: half + half };
  });
}

/** `Nov · 8 min` for a git-log row. The month names and the minutes word come
    from the CMS (`date_months`, space-separated; `date_minutes`). */
export function postMeta(
  date: string,
  minutes: number | null | undefined,
  months: string = TEXT_DEFAULTS.date_months,
  minutesWord: string = TEXT_DEFAULTS.date_minutes,
): string {
  const m = months.split(/\s+/)[Number(date.slice(5, 7)) - 1] ?? "";
  return minutes ? `${m} · ${minutes} ${minutesWord}` : m;
}

/** Portugal's bounding box: the pin on the dot map is placed inside it. */
const BOX = { latMin: 36.9, latMax: 42.2, lonMin: -9.6, lonMax: -6.1 };

export function inPortugal(lat: number | null, lon: number | null): boolean {
  return lat != null && lon != null && lat >= BOX.latMin && lat <= BOX.latMax && lon >= BOX.lonMin && lon <= BOX.lonMax;
}

/** `41.1579°N · 8.6291°W`; the letters are CMS text (Portuguese writes O for west). */
export function coordLabel(
  lat: number,
  lon: number,
  digits = 4,
  sep = " · ",
  compass: { n: string; s: string; e: string; w: string } = { n: "N", s: "S", e: "E", w: "W" },
): string {
  return `${Math.abs(lat).toFixed(digits)}°${lat >= 0 ? compass.n : compass.s}${sep}${Math.abs(lon).toFixed(digits)}°${lon >= 0 ? compass.e : compass.w}`;
}

type Pt = { x: number; y: number };

/** The dot map of mainland Portugal on the location hover card (the board's
    outline, sampled on a grid), with a `project(lat, lon)` for the CMS pin and Lisbon placed. Static. */
export function portugalMap(): { dots: Pt[]; project: (lat: number, lon: number) => Pt; lisbon: Pt } {
  const PT: [number, number][] = [[-8.87, 41.87], [-8.62, 42.05], [-8.2, 42.15], [-7.9, 41.92], [-7.2, 41.98], [-6.6, 41.96], [-6.2, 41.6], [-6.9, 41.0], [-6.8, 40.3], [-7.0, 39.7], [-7.5, 39.6], [-7.0, 39.0], [-7.1, 38.6], [-7.3, 38.2], [-7.0, 38.0], [-7.5, 37.5], [-7.4, 37.18], [-8.0, 37.0], [-8.6, 37.1], [-8.99, 37.0], [-8.8, 37.9], [-8.85, 38.4], [-9.2, 38.65], [-9.5, 38.75], [-9.3, 39.4], [-8.9, 40.1], [-8.65, 41.15]];
  const inside = (x: number, y: number) => {
    let c = false;
    for (let i = 0, j = PT.length - 1; i < PT.length; j = i++) {
      const [xi, yi] = PT[i];
      const [xj, yj] = PT[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const proj = (lon: number, lat: number): Pt => ({
    x: +((lon + 9.7) * 0.766 * 37).toFixed(1),
    y: +((42.3 - lat) * 37).toFixed(1),
  });
  const dots: Pt[] = [];
  for (let lat = 42.25; lat > 36.9; lat -= 0.12)
    for (let lon = -9.65; lon < -6.1; lon += 0.12 / 0.766) if (inside(lon, lat)) dots.push(proj(lon, lat));
  return { dots, project: (lat, lon) => proj(lon, lat), lisbon: proj(-9.14, 38.72) };
}
