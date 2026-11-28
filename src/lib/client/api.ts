"use client";

export class ApiClientError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public details?: Record<string, string[]>,
  ) {
    super(message);
  }
}

// one refresh at a time, shared by every request that gets a 401 at the same moment
let refreshing: Promise<boolean> | null = null;
function refreshSession() {
  refreshing ??= fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

type Opts = { method?: string; body?: unknown; signal?: AbortSignal };

/**
 * fetch + JSON. If the access cookie has expired (401) it transparently calls /api/auth/refresh once
 * (rotating the refresh cookie) and retries; if that fails the user is sent to the login page.
 */
export async function api<T = unknown>(url: string, opts: Opts = {}): Promise<T> {
  const run = () =>
    fetch(url, {
      method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
      headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      credentials: "same-origin",
      signal: opts.signal,
      cache: "no-store",
    });

  let res = await run();
  if (res.status === 401 && !url.startsWith("/api/auth/")) {
    if (await refreshSession()) {
      res = await run();
    } else if (typeof window !== "undefined") {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      return new Promise<T>(() => {});
    }
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiClientError(
      data?.error?.message ?? res.statusText ?? "Request failed",
      res.status,
      data?.error?.code,
      data?.error?.details,
    );
  }
  return data as T;
}

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");
