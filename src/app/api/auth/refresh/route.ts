import { NextRequest, NextResponse } from "next/server";
import { handler, ok, ApiError } from "@/lib/api";
import { requireTenant } from "@/lib/tenant";
import { COOKIE, applyAuthCookies, clearAuthCookies, rotateSession, safeNext } from "@/lib/auth/session";

async function doRefresh(req: NextRequest) {
  const tenant = await requireTenant();
  const result = await rotateSession(req.cookies.get(COOKIE.refresh)?.value);
  if (result.user.role !== "SUPER_ADMIN" && result.user.tenantId !== tenant.id) {
    throw new ApiError(401, "Session belongs to another tenant", "TENANT_MISMATCH");
  }
  return result;
}

/** XHR refresh – used by the client fetch wrapper when an API call returns 401. */
export const POST = handler(async (req: NextRequest) => {
  try {
    const { access, refresh } = await doRefresh(req);
    return applyAuthCookies(ok({ ok: true }), { access, refresh });
  } catch (e) {
    if (e instanceof ApiError) {
      const res = NextResponse.json({ error: { message: e.message, code: e.code } }, { status: 401 });
      return clearAuthCookies(res);
    }
    throw e;
  }
});

/**
 * Navigation refresh – server components can't set cookies, so an expired access token sends the browser
 * here (via middleware / requirePageUser). We rotate, set cookies, then bounce back to `next`.
 */
export const GET = handler(async (req: NextRequest) => {
  const next = safeNext(req.nextUrl.searchParams.get("next"), "/");
  try {
    const { access, refresh } = await doRefresh(req);
    const res = NextResponse.redirect(new URL(next, req.url));
    applyAuthCookies(res, { access, refresh });
    res.cookies.set("fh_rf", "1", { path: "/", maxAge: 8, httpOnly: true, sameSite: "lax" });
    return res;
  } catch (e) {
    if (e instanceof ApiError) {
      const res = NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(next)}`, req.url));
      return clearAuthCookies(res);
    }
    throw e;
  }
});
