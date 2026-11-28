import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError, type ZodTypeAny, type z } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export type Ctx<P extends Record<string, string> = Record<string, string>> = {
  params: Promise<P>;
};

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Wraps a route handler:
 *  - basic CSRF defence (Origin must match Host on unsafe methods; cookies are also SameSite=Lax)
 *  - uniform JSON errors for ApiError / Zod / Prisma failures
 */
export function handler<C = unknown>(fn: (req: NextRequest, ctx: C) => Promise<Response> | Response) {
  return async (req: NextRequest, ctx: C): Promise<Response> => {
    try {
      if (!SAFE.has(req.method)) {
        const origin = req.headers.get("origin");
        if (origin) {
          const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
          if (new URL(origin).host !== host) throw new ApiError(403, "Cross-origin request blocked");
        }
      }
      return await fn(req, ctx);
    } catch (e) {
      return toErrorResponse(e);
    }
  };
}

function toErrorResponse(e: unknown): NextResponse {
  if (e instanceof ApiError) {
    return NextResponse.json(
      { error: { message: e.message, code: e.code, details: e.details } },
      { status: e.status },
    );
  }
  if (e instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          message: e.issues[0] ? `${e.issues[0].path.join(".") || "body"}: ${e.issues[0].message}` : "Invalid input",
          code: "VALIDATION",
          details: e.flatten().fieldErrors,
        },
      },
      { status: 400 },
    );
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002") return NextResponse.json({ error: { message: "That already exists", code: "CONFLICT" } }, { status: 409 });
    if (e.code === "P2025") return NextResponse.json({ error: { message: "Not found", code: "NOT_FOUND" } }, { status: 404 });
    if (e.code === "P2003")
      return NextResponse.json(
        { error: { message: "It is still referenced by other records", code: "IN_USE" } },
        { status: 409 },
      );
  }
  console.error("[api] unhandled", e);
  return NextResponse.json({ error: { message: "Something went wrong", code: "INTERNAL" } }, { status: 500 });
}

export async function parseBody<S extends ZodTypeAny>(req: NextRequest, schema: S): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError(400, "Request body must be valid JSON", "BAD_JSON");
  }
  return schema.parse(raw);
}

export const ok = <T>(data: T, init?: ResponseInit) => NextResponse.json(data, init);

// --- tiny in-memory rate limiter (swap for Redis/Upstash when running multiple instances) ---
const buckets = new Map<string, { n: number; reset: number }>();
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { n: 1, reset: now + windowMs });
    return;
  }
  b.n += 1;
  if (b.n > max) throw new ApiError(429, "Too many attempts, please try again shortly", "RATE_LIMIT");
}

export function clientIp(req: NextRequest) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}
