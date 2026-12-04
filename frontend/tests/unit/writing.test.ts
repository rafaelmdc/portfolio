import { describe, it, expect } from "vitest";
import { activeKind, filterPosts, groupByYear, topicsOf, monthYear, kindLabel, firstQuote } from "@/lib/writing";
import { TEXT_DEFAULTS } from "@/lib/text-defaults";
import type { BlogListItem } from "@/lib/types";

const post = (id: number, date: string, kind: string | undefined, tags: string[] = []) =>
  ({ id, date, kind, tag_names: tags, title: `p${id}`, meta: { slug: `p${id}` } }) as unknown as BlogListItem;

const posts = [
  post(1, "2026-11-08", "essay", ["nextflow", "pipelines"]),
  post(2, "2026-10-12", "field-note", ["16S", "pipelines"]),
  post(3, "2025-09-20", "til", ["polyQ"]),
  post(4, "2025-01-02", undefined, []),
];

describe("writing helpers", () => {
  it("accepts only the three kinds from the URL", () => {
    expect(activeKind("til")).toBe("til");
    expect(activeKind("field-note")).toBe("field-note");
    expect(activeKind("nope")).toBe("");
    expect(activeKind(undefined)).toBe("");
    expect(activeKind(["essay", "til"])).toBe("essay");
  });

  it("filters by kind, keeping everything for ''", () => {
    expect(filterPosts(posts, "").length).toBe(4);
    expect(filterPosts(posts, "til").map((p) => p.id)).toEqual([3]);
  });

  it("groups newest-first by year", () => {
    const g = groupByYear(posts);
    expect(g.map((y) => [y.year, y.posts.map((p) => p.id)])).toEqual([
      ["2026", [1, 2]],
      ["2025", [3, 4]],
    ]);
    expect(groupByYear([])).toEqual([]);
  });

  it("topics are tag names by frequency, then alphabetically, capped", () => {
    expect(topicsOf(posts, 3)).toEqual(["pipelines", "16S", "nextflow"]);
  });

  it("formats the Now date as month and year from the CMS month names", () => {
    expect(monthYear("2026-12-01", TEXT_DEFAULTS.date_months)).toBe("Dec 2026");
    expect(monthYear(null, TEXT_DEFAULTS.date_months)).toBe("");
  });

  it("kind labels come from the text table", () => {
    expect(kindLabel("field-note", TEXT_DEFAULTS)).toBe(TEXT_DEFAULTS.writing_kind_field_note);
    expect(kindLabel("weird", TEXT_DEFAULTS)).toBe("");
  });

  it("finds the first pull quote, also inside a section", () => {
    const q = (id: string, value: unknown) => ({ type: "quote", id, value });
    expect(firstQuote([])).toBe("");
    expect(firstQuote([q("a", "one"), q("b", "two")] as never)).toBe("one");
    expect(firstQuote([{ type: "section", id: "s", value: { inner: [q("c", { quote: "deep" })] } }] as never)).toBe("deep");
  });
});
