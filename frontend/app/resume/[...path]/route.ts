import type { NextRequest } from "next/server";
import { proxyTo } from "@/lib/proxy";

export const dynamic = "force-dynamic";

// /resume/pdf returns a 302 to /documents/<id>/<file>; proxyTo passes the
// redirect through with its relative Location, so the browser re-enters the
// /documents route handler for the actual file.
export async function GET(req: NextRequest) {
  return proxyTo(req);
}

export const HEAD = GET;
