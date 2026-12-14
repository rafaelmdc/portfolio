import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { CMS_TAG } from "@/lib/api";

/** On-demand refresh, called by Django after a publish or a settings / CV save
    (see `main/revalidate.py`). Drops every cached CMS fetch and rendered page,
    so the next visit shows the change instead of waiting for the ISR window.
    Needs the shared secret; without REVALIDATE_SECRET it is off (404). */
/** Equal secrets, compared in constant time (hashing first makes the
    lengths equal, so the length of the secret doesn't leak either). */
const sameSecret = (given: string, secret: string): boolean =>
  timingSafeEqual(createHash("sha256").update(given).digest(), createHash("sha256").update(secret).digest());

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) return new Response("Not found", { status: 404 });
  if (!sameSecret(request.headers.get("x-revalidate-secret") ?? "", secret)) {
    return new Response("Forbidden", { status: 403 });
  }
  revalidateTag(CMS_TAG, { expire: 0 });
  revalidatePath("/", "layout");
  return Response.json({ revalidated: true });
}
