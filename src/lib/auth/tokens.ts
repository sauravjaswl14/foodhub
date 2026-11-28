import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { createHash, randomUUID } from "crypto";
import { env, assertProductionSecrets } from "../env";
import type { Role } from "../enums";

const ISS = "foodhub";
const AUD = "foodhub-web";
const enc = new TextEncoder();

const accessKey = () => enc.encode(env.accessSecret);
const refreshKey = () => enc.encode(env.refreshSecret);

export type AccessClaims = {
  sub: string; // user id
  tid: string | null; // tenant id (null for platform super admins)
  role: Role;
  sid: string; // session id
};

const now = () => Math.floor(Date.now() / 1000);

export async function signAccess(c: AccessClaims): Promise<string> {
  assertProductionSecrets();
  return new SignJWT({ tid: c.tid, role: c.role, sid: c.sid, typ: "access" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(c.sub)
    .setIssuer(ISS)
    .setAudience(AUD)
    .setIssuedAt()
    .setExpirationTime(now() + env.accessTtl)
    .sign(accessKey());
}

export async function verifyAccess(token: string): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, accessKey(), { issuer: ISS, audience: AUD, algorithms: ["HS256"] });
    if (payload.typ !== "access" || !payload.sub || typeof payload.sid !== "string") return null;
    return {
      sub: payload.sub,
      tid: (payload.tid as string | null) ?? null,
      role: payload.role as Role,
      sid: payload.sid,
    };
  } catch {
    return null;
  }
}

export async function signRefresh(sub: string, sid: string): Promise<string> {
  assertProductionSecrets();
  return new SignJWT({ sid, typ: "refresh" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setIssuer(ISS)
    .setAudience(AUD)
    .setJti(randomUUID()) // makes every refresh token unique, even within the same second
    .setIssuedAt()
    .setExpirationTime(now() + env.refreshTtl)
    .sign(refreshKey());
}

export async function verifyRefresh(token: string): Promise<{ sub: string; sid: string } | null> {
  try {
    const { payload } = await jwtVerify(token, refreshKey(), { issuer: ISS, audience: AUD, algorithms: ["HS256"] });
    if (payload.typ !== "refresh" || !payload.sub || typeof payload.sid !== "string") return null;
    return { sub: payload.sub, sid: payload.sid };
  } catch {
    return null;
  }
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
