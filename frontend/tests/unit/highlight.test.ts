import { describe, it, expect } from "vitest";
import { highlight } from "@/lib/highlight";

describe("highlight", () => {
  it("colours a known language with light and dark theme variables", async () => {
    const html = await highlight("def f():\n    return 1", "python");
    expect(html).toContain("--shiki-light:");
    expect(html).toContain("--shiki-dark:");
    expect(html).toMatch(/<span[^>]*>def<\/span>/);
  });

  it("falls back to plain text for 'text' and for languages it does not know", async () => {
    for (const lang of ["text", "cobol", ""]) {
      const html = await highlight("MOVE A TO B", lang);
      expect(html).toContain("MOVE A TO B");
      expect(html).toContain("<pre");
    }
  });

  it("escapes markup in the code", async () => {
    const html = await highlight("<script>alert(1)</script>", "html");
    expect(html).not.toContain("<script");
    expect(html).toContain("&#x3C;");
  });
});
