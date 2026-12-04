import { describe, it, expect } from "vitest";
import { fontCssUrl } from "@/lib/og";

describe("og font url", () => {
  it("asks for exactly the card's characters, so a glyph like ∩ is in the file", () => {
    const url = new URL(fontCssUrl("JetBrains Mono", 700, "# Bioinformatics · biology ∩ data"));
    expect(url.searchParams.get("text")).toBe("# Bioinformatics · biology ∩ data");
    expect(url.search).toContain(encodeURIComponent("∩"));
    expect(url.searchParams.get("family")).toBe("JetBrains Mono:wght@700");
  });
  it("without text it is the plain family request", () => {
    expect(new URL(fontCssUrl("JetBrains Mono", 400)).searchParams.has("text")).toBe(false);
  });
});
