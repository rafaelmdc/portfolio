import { describe, it, expect } from "vitest";
import { splitFootnotes, usedNotes } from "@/lib/footnotes";

describe("splitFootnotes", () => {
  it("links each marker in range and reports the numbers in first-use order", () => {
    const r = splitFootnotes("a[^1] b[^2]", 2);
    expect(r.used).toEqual([1, 2]);
    expect(r.html).toBe(
      'a<sup><a href="#fn-1" id="ref-1" class="fnref">1</a></sup> b<sup><a href="#fn-2" id="ref-2" class="fnref">2</a></sup>',
    );
  });

  it("leaves markers outside 1..noteCount as literal text", () => {
    expect(splitFootnotes("a[^3]", 2).html).toBe("a[^3]");
    expect(splitFootnotes("a[^0]", 2).html).toBe("a[^0]");
    expect(splitFootnotes("a[^1]", 0).html).toBe("a[^1]");
    expect(splitFootnotes("a[^3]", 2).used).toEqual([]);
  });

  it("gives a repeated marker a link but only one id", () => {
    const r = splitFootnotes("a[^1] again[^1]", 1);
    expect(r.html.match(/id="ref-1"/g)?.length).toBe(1);
    expect(r.html.match(/href="#fn-1"/g)?.length).toBe(2);
    expect(r.used).toEqual([1]);
  });

  it("shares the seen set across calls, so ids stay unique over paragraphs", () => {
    const seen = new Set<number>();
    const a = splitFootnotes("x[^2]", 2, { seen });
    const b = splitFootnotes("y[^2][^1]", 2, { seen });
    expect(a.html).toContain('id="ref-2"');
    expect(b.html).not.toContain('id="ref-2"');
    expect(b.html).toContain('id="ref-1"');
  });

  it("adds a CMS aria label when given, escaped", () => {
    const r = splitFootnotes("a[^1]", 1, { label: (n) => `Note "${n}"` });
    expect(r.html).toContain('aria-label="Note &quot;1&quot;"');
  });
});

describe("splitFootnotes in rich text", () => {
  it("leaves a marker inside an attribute untouched", () => {
    const html = '<p><a href="https://x.org/a[^1]" title="t[^1]">site</a> and[^1]</p>';
    const r = splitFootnotes(html, 1);
    expect(r.html.startsWith('<p><a href="https://x.org/a[^1]" title="t[^1]">site</a> and<sup>')).toBe(true);
    expect(r.used).toEqual([1]);
  });
  it("leaves a marker inside link or code text untouched", () => {
    const html = '<p><a href="/x">see[^1]</a> <code>a[^1]</code></p><pre>b[^1]</pre>';
    expect(splitFootnotes(html, 1)).toEqual({ html, used: [] });
  });
  it("links a marker in plain text, also next to formatting", () => {
    const r = splitFootnotes("<p><b>bold</b> text[^1]<i>x</i></p>", 1);
    expect(r.html).toBe('<p><b>bold</b> text<sup><a href="#fn-1" id="ref-1" class="fnref">1</a></sup><i>x</i></p>');
  });
});

describe("usedNotes", () => {
  it("finds markers in paragraphs and callouts, including inside sections", () => {
    const blocks = [
      { type: "paragraph", id: "a", value: { text: "<p>x[^2]</p>" } },
      { type: "section", id: "b", value: { inner: [{ type: "paragraph", id: "c", value: { text: "y[^1] z[^9]" } }] } },
      { type: "callout", id: "d", value: { text: "w[^3]" } },
    ];
    expect([...usedNotes(blocks, 3)].sort()).toEqual([1, 2, 3]);
  });
});
