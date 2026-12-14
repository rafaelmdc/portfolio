import type { ProjectListItem } from "@/lib/types";

/** A filter value: a category lowercased and trimmed. Blank means no category. */
export const catKey = (c?: string | null): string => (c ?? "").trim().toLowerCase();

/** `Pipelines and tools` -> `pipelines-and-tools`. */
export const kebab = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** `PAARTA_PAASTA`: the FASTA id of a project, from its slug. */
export const fastaId = (p: ProjectListItem): string => p.meta.slug.replace(/-/g, "_").toUpperCase();

/** Distinct categories, in the order they are dragged into in the CMS
    (Settings → Project categories); without that order, the most projects
    first (ties keep the list's order). Projects without a category are in no
    chip: they only show under `--all`. */
export function categoryChips(projects: ProjectListItem[]): string[] {
  const count = new Map<string, number>();
  const order = new Map<string, number>();
  for (const p of projects) {
    const k = catKey(p.category);
    if (!k) continue;
    count.set(k, (count.get(k) ?? 0) + 1);
    if (typeof p.category_order === "number") order.set(k, p.category_order);
  }
  const at = (k: string) => order.get(k) ?? Infinity;
  return [...count.entries()]
    .sort((a, b) => at(a[0]) - at(b[0]) || b[1] - a[1])
    .map(([k]) => k);
}

/** The filter to apply for a `?category=` value: an unknown one means all (""). */
export function activeCategory(projects: ProjectListItem[], raw: string | null | undefined): string {
  const k = catKey(raw);
  return k && categoryChips(projects).includes(k) ? k : "";
}

export function filterProjects(projects: ProjectListItem[], category: string): ProjectListItem[] {
  return category ? projects.filter((p) => catKey(p.category) === category) : projects;
}
