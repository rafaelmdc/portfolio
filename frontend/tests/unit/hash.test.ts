import { describe, it, expect } from "vitest";
import { shortHash } from "@/lib/hash";

describe("shortHash", () => {
  it("is 7 lowercase hex chars", () => expect(shortHash(42)).toMatch(/^[0-9a-f]{7}$/));
  it("is stable", () => expect(shortHash(42)).toBe(shortHash(42)));
  it("differs per id", () => expect(shortHash(42)).not.toBe(shortHash(43)));
});
