"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "motion/react";
import { api, ApiClientError, errMsg } from "@/lib/client/api";
import { toast } from "@/lib/client/stores";

type Mode = "login" | "register";

export function AuthForm({ mode, next, tenantName, demo }: { mode: Mode; next: string | null; tenantName: string; demo: { label: string; email: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const body = mode === "login" ? { email: form.email, password: form.password } : form;
      const res = await api<{ user: { name: string }; next: string }>(`/api/auth/${mode}`, { method: "POST", body });
      toast.ok(mode === "login" ? `Welcome back, ${res.user.name.split(" ")[0]}` : `Welcome to ${tenantName}, ${res.user.name.split(" ")[0]}`);
      router.push(next && next !== "/" ? next : res.next);
      router.refresh();
    } catch (err) {
      setError(errMsg(err));
      if (err instanceof ApiClientError && err.details) setFields(err.details);
    } finally {
      setBusy(false);
    }
  }

  const isLogin = mode === "login";
  const fieldErr = (k: string) => fields[k]?.[0];

  return (
    <div className="mx-auto grid min-h-[70vh] max-w-5xl items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1fr_1fr]">
      <div className="hidden md:block">
        <h1 className="text-6xl font-extrabold leading-[0.95]">{isLogin ? "Good to see you again." : "Hungry? Let's get you set up."}</h1>
        <p className="mt-5 max-w-sm text-lg text-moss">
          {isLogin ? "Sign in to place orders and follow your rider live." : "One account is all it takes to order and track deliveries."}
        </p>
        {isLogin && demo.length > 0 && (
          <div className="mt-8 rounded-3xl border border-dashed border-ink/25 p-5">
            <p className="mb-3 text-sm font-bold">Demo accounts (password: Password123!)</p>
            <div className="flex flex-wrap gap-2">
              {demo.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  className="chip hover:bg-butter"
                  onClick={() => setForm((f) => ({ ...f, email: d.email, password: "Password123!" }))}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <motion.form
        onSubmit={submit}
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="panel space-y-4 p-6 shadow-lift sm:p-8"
        noValidate
      >
        <h2 className="text-3xl font-extrabold">{isLogin ? "Sign in" : "Create account"}</h2>

        {!isLogin && (
          <div>
            <label className="label" htmlFor="name">Full name</label>
            <input id="name" className="input" autoComplete="name" required value={form.name} onChange={set("name")} />
            {fieldErr("name") && <p className="mt-1 text-sm text-red-600">{fieldErr("name")}</p>}
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className="input" autoComplete="email" required value={form.email} onChange={set("email")} />
          {fieldErr("email") && <p className="mt-1 text-sm text-red-600">{fieldErr("email")}</p>}
        </div>
        {!isLogin && (
          <div>
            <label className="label" htmlFor="phone">Phone <span className="font-normal text-moss">(for the rider)</span></label>
            <input id="phone" type="tel" className="input" autoComplete="tel" value={form.phone} onChange={set("phone")} />
          </div>
        )}
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" className="input" autoComplete={isLogin ? "current-password" : "new-password"} required minLength={isLogin ? 1 : 8} value={form.password} onChange={set("password")} />
          {fieldErr("password") && <p className="mt-1 text-sm text-red-600">{fieldErr("password")}</p>}
          {!isLogin && <p className="mt-1 text-sm text-moss">At least 8 characters.</p>}
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        )}

        <button className="btn-brand w-full !py-3.5 text-base" disabled={busy}>
          {busy ? "One moment…" : isLogin ? "Sign in" : "Create account"}
        </button>

        <p className="text-center text-sm text-moss">
          {isLogin ? "New here? " : "Already have an account? "}
          <Link className="font-bold text-ink underline underline-offset-4" href={`${isLogin ? "/register" : "/login"}${next ? `?next=${encodeURIComponent(next)}` : ""}`}>
            {isLogin ? "Create an account" : "Sign in"}
          </Link>
        </p>
      </motion.form>
    </div>
  );
}
