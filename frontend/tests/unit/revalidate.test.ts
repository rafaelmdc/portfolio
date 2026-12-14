import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const calls: string[] = [];
vi.mock("next/cache", () => ({
  revalidateTag: (tag: string) => calls.push(`tag:${tag}`),
  revalidatePath: (path: string, type?: string) => calls.push(`path:${path}:${type}`),
}));

import { POST } from "@/app/api/revalidate/route";

const req = (secret?: string) =>
  new Request("http://x/api/revalidate", {
    method: "POST",
    headers: secret ? { "x-revalidate-secret": secret } : {},
  });

describe("/api/revalidate", () => {
  beforeEach(() => {
    calls.length = 0;
  });
  afterEach(() => {
    delete process.env.REVALIDATE_SECRET;
  });

  it("is off without a configured secret", async () => {
    expect((await POST(req("x"))).status).toBe(404);
    expect(calls).toEqual([]);
  });

  it("refuses a wrong secret", async () => {
    process.env.REVALIDATE_SECRET = "s3cret";
    expect((await POST(req("nope"))).status).toBe(403);
    expect((await POST(req())).status).toBe(403);
    expect(calls).toEqual([]);
  });

  it("drops the CMS cache and every page with the right secret", async () => {
    process.env.REVALIDATE_SECRET = "s3cret";
    const res = await POST(req("s3cret"));
    expect(res.status).toBe(200);
    expect(calls).toEqual(["tag:cms", "path:/:layout"]);
  });
});
