import { describe, it, expect } from "vitest";
import { related } from "@/lib/api";

const p = (slug: string, tags: string[], date: string | null) => ({ title: slug, meta: { slug }, tag_names: tags, date });

describe("related", () => {
  const me = p("me", ["a", "b"], "2026-01-01");
  const list = [
    p("old", ["a"], "2024-01-01"),
    p("none", ["z"], "2026-02-01"),
    p("two", ["a", "b"], "2020-01-01"),
    p("new", ["b"], "2026-06-01"),
    p("mid", ["a"], "2025-01-01"),
    me,
  ];
  it("most shared tags first, ties newest first, never itself, capped at 3", () => {
    expect(related(list, me).map((x) => x.meta.slug)).toEqual(["two", "new", "mid"]);
  });
  it("is empty when nothing shares a tag", () => {
    expect(related([p("x", ["q"], null), me], me)).toEqual([]);
  });
});
