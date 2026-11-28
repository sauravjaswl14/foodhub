const num = (v: string | undefined, d: number) => {
  const n = Number(v);
  return v && Number.isFinite(n) && n > 0 ? n : d;
};

const DEV_ACCESS = "dev-access-secret-change-me-at-least-32-chars";
const DEV_REFRESH = "dev-refresh-secret-change-me-at-least-32-chars";

export const env = {
  isProd: process.env.NODE_ENV === "production",
  accessSecret: process.env.JWT_ACCESS_SECRET || DEV_ACCESS,
  refreshSecret: process.env.JWT_REFRESH_SECRET || DEV_REFRESH,
  accessTtl: num(process.env.ACCESS_TOKEN_TTL, 15 * 60),
  refreshTtl: num(process.env.REFRESH_TOKEN_TTL, 7 * 24 * 60 * 60),
  cookieSecure:
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === "true"
      : process.env.NODE_ENV === "production",
  rootDomain: process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost",
  defaultTenant: process.env.DEFAULT_TENANT || "foodhub",
  allowTenantOverride:
    process.env.NODE_ENV !== "production" || process.env.ALLOW_TENANT_OVERRIDE === "true",
};

export function assertProductionSecrets() {
  if (env.isProd && (env.accessSecret === DEV_ACCESS || env.refreshSecret === DEV_REFRESH)) {
    throw new Error("JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set in production");
  }
  if (env.accessSecret.length < 32 || env.refreshSecret.length < 32) {
    throw new Error("JWT secrets must be at least 32 characters");
  }
}
