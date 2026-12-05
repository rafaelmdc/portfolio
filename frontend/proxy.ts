import { NextResponse, type NextRequest } from "next/server";
import { INTRO_COOKIE } from "@/lib/intro";

/** A hard reload (Ctrl+F5 / Ctrl+Shift+R) replays the boot intro.
    Browsers send `Cache-Control: no-cache` (or `Pragma: no-cache`) on a hard
    reload and `max-age=0` on a normal one. On a hard-reloaded page we expire
    the intro cookie in the response, so the pre-paint script sees a fresh
    session and plays the intro once more. Nothing else is touched. */
export function proxy(request: NextRequest) {
  const isPage = request.headers.get("sec-fetch-dest") === "document";
  const cc = `${request.headers.get("cache-control") ?? ""} ${request.headers.get("pragma") ?? ""}`;
  const hardReload = /\bno-cache\b/i.test(cc);
  if (!isPage || !hardReload || !request.cookies.has(INTRO_COOKIE)) return NextResponse.next();
  const res = NextResponse.next();
  res.cookies.set({ name: INTRO_COOKIE, value: "", path: "/", maxAge: 0, sameSite: "lax" });
  return res;
}

export const config = {
  // pages only: skip Next internals, the backend proxies and static files
  matcher: ["/((?!_next/|api/|media/|documents/|resume/|preview|.*\\.[a-z0-9]+$).*)"],
};
