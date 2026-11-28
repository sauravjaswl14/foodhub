import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge middleware
 *  1. Tenant resolution  -> forwards x-tenant-slug / x-tenant-host / x-tenant-source headers
 *  2. Page protection    -> no access cookie? use the session flag to bounce through /api/auth/refresh,
 *                           otherwise send to /login.
 *
 * Tenants resolve from (in order): sub-domain (<slug>.ROOT_DOMAIN), ?tenant= override (dev / opt-in),
 * the override cookie, then the custom-domain host, then DEFAULT_TENANT.
 */

const PROTECTED = ["/dashboard", "/rider", "/platform", "/orders", "/checkout", "/account"];
const ROOT = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost").toLowerCase();
const OVERRIDE_OK = process.env.NODE_ENV !== "production" || process.env.ALLOW_TENANT_OVERRIDE === "true";
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,40}$/;

export function middleware(req: NextRequest) {
  const hostname = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").toLowerCase().split(":")[0];
  const url = req.nextUrl;

  let slug: string | null = null;
  let source: "subdomain" | "override" | "domain" | "default" = "default";
  let customHost: string | null = null;
  let setOverrideCookie: string | null = null;

  if (hostname !== ROOT && hostname.endsWith(`.${ROOT}`)) {
    const sub = hostname.slice(0, -(ROOT.length + 1)).split(".").pop() ?? "";
    if (sub && sub !== "www" && SLUG_RE.test(sub)) {
      slug = sub;
      source = "subdomain";
    }
  } else if (hostname !== ROOT && hostname !== `www.${ROOT}` && !/^[\d.:]+$/.test(hostname)) {
    customHost = hostname;
    source = "domain";
  }

  if (!slug && OVERRIDE_OK) {
    const q = url.searchParams.get("tenant")?.toLowerCase();
    const c = req.cookies.get("fh_tenant")?.value;
    if (q && SLUG_RE.test(q)) {
      slug = q;
      source = "override";
      setOverrideCookie = q;
    } else if (c && SLUG_RE.test(c)) {
      slug = c;
      source = "override";
    }
  }

  // ---- page protection ----
  const path = url.pathname;
  if (PROTECTED.some((p) => path === p || path.startsWith(`${p}/`)) && !req.cookies.get("fh_at")) {
    const dest = req.nextUrl.clone();
    dest.search = "";
    if (req.cookies.get("fh_sess")) {
      dest.pathname = "/api/auth/refresh";
      dest.searchParams.set("next", path + url.search);
    } else {
      dest.pathname = "/login";
      dest.searchParams.set("next", path + url.search);
    }
    return NextResponse.redirect(dest);
  }

  const headers = new Headers(req.headers);
  headers.delete("x-tenant-slug");
  headers.delete("x-tenant-host");
  headers.delete("x-tenant-source");
  if (slug) headers.set("x-tenant-slug", slug);
  if (customHost) headers.set("x-tenant-host", customHost);
  headers.set("x-tenant-source", source);
  headers.set("x-pathname", path + url.search);

  const res = NextResponse.next({ request: { headers } });
  if (setOverrideCookie) {
    res.cookies.set("fh_tenant", setOverrideCookie, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 30 });
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
