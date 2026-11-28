import "server-only";
import { randomUUID } from "crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { prisma } from "../db";
import { env } from "../env";
import { ApiError, clientIp } from "../api";
import { resolveTenant } from "../tenant";
import { sha256, signAccess, signRefresh, verifyAccess, verifyRefresh } from "./tokens";
import type { Role } from "../enums";

/**
 * Cookie layout
 *  fh_at    httpOnly  path=/          short-lived access JWT (15m)
 *  fh_rt    httpOnly  path=/api/auth  long-lived refresh JWT (7d) – only ever sent to the auth endpoints
 *  fh_sess  httpOnly  path=/          "a refresh token exists" flag, lets middleware bounce through /api/auth/refresh
 * Cookies are host-only (no Domain), so every tenant sub-domain has an isolated session jar.
 */
export const COOKIE = { access: "fh_at", refresh: "fh_rt", flag: "fh_sess" } as const;

const base = { httpOnly: true, secure: env.cookieSecure, sameSite: "lax" as const };

export function applyAuthCookies(res: NextResponse, t: { access: string; refresh?: string }) {
  res.cookies.set(COOKIE.access, t.access, { ...base, path: "/", maxAge: env.accessTtl });
  if (t.refresh) {
    res.cookies.set(COOKIE.refresh, t.refresh, { ...base, path: "/api/auth", maxAge: env.refreshTtl });
    res.cookies.set(COOKIE.flag, "1", { ...base, path: "/", maxAge: env.refreshTtl });
  }
  return res;
}

export function clearAuthCookies(res: NextResponse) {
  res.cookies.set(COOKIE.access, "", { ...base, path: "/", maxAge: 0 });
  res.cookies.set(COOKIE.refresh, "", { ...base, path: "/api/auth", maxAge: 0 });
  res.cookies.set(COOKIE.flag, "", { ...base, path: "/", maxAge: 0 });
  return res;
}

type SessionUser = { id: string; tenantId: string | null; role: Role };

/** Creates a session row + the first access/refresh pair (login / register). */
export async function issueSession(user: SessionUser, req: NextRequest) {
  const sid = randomUUID();
  const refresh = await signRefresh(user.id, sid);
  await prisma.session.create({
    data: {
      id: sid,
      userId: user.id,
      tenantId: user.tenantId,
      tokenHash: sha256(refresh),
      userAgent: req.headers.get("user-agent")?.slice(0, 250),
      ip: clientIp(req),
      expiresAt: new Date(Date.now() + env.refreshTtl * 1000),
    },
  });
  const access = await signAccess({ sub: user.id, tid: user.tenantId, role: user.role, sid });
  return { access, refresh };
}

const GRACE_MS = 20_000;

/**
 * Refresh-token rotation with reuse detection.
 *  - the presented token must match the session's current hash  -> rotate (new refresh + access)
 *  - or the previous hash within a short grace window            -> parallel tab race: new access only
 *  - anything else (a replayed old token)                        -> the whole session is revoked
 */
export async function rotateSession(refreshToken: string | undefined) {
  if (!refreshToken) throw new ApiError(401, "No refresh token", "NO_REFRESH");
  const claims = await verifyRefresh(refreshToken);
  if (!claims) throw new ApiError(401, "Invalid refresh token", "BAD_REFRESH");

  const session = await prisma.session.findUnique({
    where: { id: claims.sid },
    include: { user: { select: { id: true, tenantId: true, role: true, active: true } } },
  });
  if (!session || session.userId !== claims.sub || session.revokedAt || session.expiresAt < new Date() || !session.user.active) {
    throw new ApiError(401, "Session expired", "SESSION_EXPIRED");
  }

  const hash = sha256(refreshToken);
  const u = session.user;

  if (hash === session.tokenHash) {
    const refresh = await signRefresh(u.id, session.id);
    // compare-and-swap so two simultaneous refreshes can't both rotate
    const swapped = await prisma.session.updateMany({
      where: { id: session.id, tokenHash: hash },
      data: {
        tokenHash: sha256(refresh),
        prevTokenHash: hash,
        rotatedAt: new Date(),
        rotation: { increment: 1 },
        lastUsedAt: new Date(),
        expiresAt: new Date(Date.now() + env.refreshTtl * 1000),
      },
    });
    if (swapped.count === 1) {
      const access = await signAccess({ sub: u.id, tid: u.tenantId, role: u.role as Role, sid: session.id });
      return { access, refresh, user: u as SessionUser };
    }
  }

  if (
    hash === session.prevTokenHash &&
    session.rotatedAt &&
    Date.now() - session.rotatedAt.getTime() < GRACE_MS
  ) {
    const access = await signAccess({ sub: u.id, tid: u.tenantId, role: u.role as Role, sid: session.id });
    return { access, refresh: undefined, user: u as SessionUser };
  }

  // token reuse -> assume theft, kill the session
  await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
  throw new ApiError(401, "Session revoked", "TOKEN_REUSE");
}

export async function revokeSession(sid: string) {
  await prisma.session.updateMany({ where: { id: sid, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function revokeAllForUser(userId: string) {
  await prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

// ---------------------------------------------------------------------------------------------
// Reading the current user
// ---------------------------------------------------------------------------------------------

export type Auth = { id: string; role: Role; tenantId: string | null; sid: string };

export const getAuth = cache(async (): Promise<Auth | null> => {
  const store = await cookies();
  const token = store.get(COOKIE.access)?.value;
  if (!token) return null;
  const claims = await verifyAccess(token);
  if (!claims) return null;

  const tenant = await resolveTenant();
  if (!tenant) return null;
  // a token is only valid on the tenant it was issued for (platform admins work on every tenant)
  if (claims.role !== "SUPER_ADMIN" && claims.tid !== tenant.id) return null;

  const s = await prisma.session.findUnique({
    where: { id: claims.sid },
    select: { revokedAt: true, expiresAt: true, user: { select: { active: true } } },
  });
  if (!s || s.revokedAt || s.expiresAt < new Date() || !s.user.active) return null;

  return { id: claims.sub, role: claims.role, tenantId: claims.tid, sid: claims.sid };
});

export type CurrentUser = { id: string; name: string; email: string; role: Role; phone: string | null };

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const auth = await getAuth();
  if (!auth) return null;
  const u = await prisma.user.findUnique({
    where: { id: auth.id },
    select: { id: true, name: true, email: true, role: true, phone: true },
  });
  return u ? { ...u, role: u.role as Role } : null;
});

// ---------------------------------------------------------------------------------------------
// Guards
// ---------------------------------------------------------------------------------------------

export type Actor = {
  id: string;
  /** effective role: a platform SUPER_ADMIN acts as ADMIN inside a tenant */
  role: Exclude<Role, "SUPER_ADMIN">;
  isSuper: boolean;
  tenantId: string;
  sid: string;
};

/** API guard – throws 401/403. */
export async function requireActor(roles?: Role[]): Promise<Actor> {
  const auth = await getAuth();
  if (!auth) throw new ApiError(401, "Please sign in", "UNAUTHENTICATED");
  const tenant = await resolveTenant();
  if (!tenant) throw new ApiError(404, "Unknown tenant");
  const isSuper = auth.role === "SUPER_ADMIN";
  const role = (isSuper ? "ADMIN" : auth.role) as Actor["role"];
  if (roles && !roles.includes(role) && !(isSuper && roles.includes("SUPER_ADMIN"))) {
    throw new ApiError(403, "You do not have access to this", "FORBIDDEN");
  }
  return { id: auth.id, role, isSuper, tenantId: tenant.id, sid: auth.sid };
}

export async function requireSuperAdmin() {
  const auth = await getAuth();
  if (!auth) throw new ApiError(401, "Please sign in", "UNAUTHENTICATED");
  if (auth.role !== "SUPER_ADMIN") throw new ApiError(403, "Platform admins only", "FORBIDDEN");
  return auth;
}

/** Page guard – redirects instead of throwing. */
export async function requirePageUser(roles?: Role[]) {
  const user = await getCurrentUser();
  if (!user) {
    const h = await headers();
    const path = h.get("x-pathname") || "/";
    const store = await cookies();
    // fh_rf is set for a few seconds after a successful refresh redirect; if we still have no user, stop looping
    if (store.get("fh_rf")) redirect(`/login?next=${encodeURIComponent(path)}`);
    // maybe the access token merely expired: try a refresh, which falls through to /login
    redirect(`/api/auth/refresh?next=${encodeURIComponent(path)}`);
  }
  const effective = user.role === "SUPER_ADMIN" ? "ADMIN" : user.role;
  if (roles && !roles.includes(user.role) && !roles.includes(effective as Role)) redirect("/");
  return user;
}

export function safeNext(next: string | null | undefined, fallback = "/") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

export function homeFor(role: Role) {
  switch (role) {
    case "SUPER_ADMIN":
      return "/platform";
    case "ADMIN":
    case "OWNER":
      return "/dashboard";
    case "RIDER":
      return "/rider";
    default:
      return "/orders";
  }
}
