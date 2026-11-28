import { NextRequest } from "next/server";
import { handler, ok } from "@/lib/api";
import { COOKIE, clearAuthCookies, revokeSession } from "@/lib/auth/session";
import { verifyAccess, verifyRefresh } from "@/lib/auth/tokens";

export const POST = handler(async (req: NextRequest) => {
  const at = req.cookies.get(COOKIE.access)?.value;
  const rt = req.cookies.get(COOKIE.refresh)?.value;
  const sid = (at && (await verifyAccess(at))?.sid) || (rt && (await verifyRefresh(rt))?.sid);
  if (sid) await revokeSession(sid);
  return clearAuthCookies(ok({ ok: true }));
});
