import { describe, it, expect } from "vitest";
import { activeCategory, categoryChips, catKey, filterProjects } from "@/lib/work";
import type { ProjectListItem } from "@/lib/types";

const p = (slug: string, category?: string) =>
  ({ id: 1, title: slug, meta: { slug }, category, tag_names: [] }) as unknown as ProjectListItem;

const list = [p("a", "Genomes"), p("b", "Tools"), p("c", "tools "), p("d"), p("e", "Genomes"), p("f", "Outreach")];

describe("work filters", () => {
  it("orders chips by count, ties by first appearance, and skips blanks", () => {
    expect(categoryChips(list)).toEqual(["genomes", "tools", "outreach"]);
  });
  it("follows the CMS's dragged category order when the API sends it", () => {
    const q = (slug: string, category: string, category_order: number) =>
      ({ ...p(slug, category), category_order }) as unknown as ProjectListItem;
    const ordered = [q("a", "Genomes", 2), q("b", "Tools", 0), q("e", "Genomes", 2), q("f", "Outreach", 1)];
    expect(categoryChips(ordered)).toEqual(["tools", "outreach", "genomes"]);
  });
  it("normalises the category", () => {
    expect(catKey(" Genomes ")).toBe("genomes");
    expect(catKey(undefined)).toBe("");
  });
  it("an unknown category means all", () => {
    expect(activeCategory(list, "nope")).toBe("");
    expect(activeCategory(list, "TOOLS")).toBe("tools");
    expect(activeCategory(list, undefined)).toBe("");
  });
  it("returns nothing for a category with no matches", () => {
    expect(filterProjects(list, "nope")).toEqual([]);
  });
  it("filters case-insensitively; uncategorised projects only show under all", () => {
    expect(filterProjects(list, "tools").map((x) => x.meta.slug)).toEqual(["b", "c"]);
    expect(filterProjects(list, "")).toHaveLength(6);
    expect(filterProjects(list, "genomes").map((x) => x.meta.slug)).not.toContain("d");
  });
});
