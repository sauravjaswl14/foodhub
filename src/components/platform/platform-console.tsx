"use client";

import { useState } from "react";
import { api, errMsg } from "@/lib/client/api";
import { toast } from "@/lib/client/stores";
import { timeAgo } from "@/lib/format";
import { Empty, Modal, Spinner } from "../ui";
import { useResource } from "../dashboard/use-resource";

type T = { id: string; slug: string; name: string; tagline: string | null; brandColor: string; domain: string | null; active: boolean; restaurants: number; orders: number; users: number; foods: number; createdAt: string };

const blank = { name: "", slug: "", tagline: "", brandColor: "#ff5a1f", currencySymbol: "$", centerLat: 37.7749, centerLng: -122.4194, adminName: "", adminEmail: "", adminPassword: "" };

export function PlatformConsole({ rootDomain }: { rootDomain: string }) {
  const { items, loading, reload } = useResource<T>("/api/platform/tenants");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: ["centerLat", "centerLng"].includes(k) ? Number(e.target.value) : e.target.value }));

  function tenantUrl(slug: string) {
    const port = window.location.port ? `:${window.location.port}` : "";
    return `${window.location.protocol}//${slug}.${rootDomain}${port}`;
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/platform/tenants", { method: "POST", body: form });
      toast.ok(`${form.name} is live`);
      setOpen(false);
      setForm(blank);
      reload();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggle(t: T) {
    try {
      await api(`/api/platform/tenants/${t.id}`, { method: "PATCH", body: { active: !t.active } });
      toast.ok(t.active ? `${t.name} suspended` : `${t.name} reactivated`);
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-xl text-moss">
          Each tenant is a separate marketplace with its own brand, restaurants, people and orders, reached at <code>slug.{rootDomain}</code>.
        </p>
        <button className="btn-brand" onClick={() => setOpen(true)}>New tenant</button>
      </div>

      {loading ? (
        <div className="grid place-items-center py-16"><Spinner /></div>
      ) : items.length === 0 ? (
        <Empty emoji="🏬" title="No tenants yet" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((t) => (
            <article key={t.id} className={`rounded-3xl border border-ink/10 bg-sheet p-6 ${t.active ? "" : "opacity-60"}`}>
              <div className="flex items-start gap-4">
                <span className="mt-1 h-10 w-10 shrink-0 rounded-full border border-ink/20" style={{ background: t.brandColor }} aria-hidden />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-2xl font-extrabold">{t.name}</h3>
                  <p className="text-sm text-moss">{t.slug}.{rootDomain} · created {timeAgo(t.createdAt)}</p>
                </div>
                <span className={`chip ${t.active ? "" : "!border-red-300 !text-red-700"}`}>{t.active ? "Live" : "Suspended"}</span>
              </div>
              <dl className="mt-5 grid grid-cols-4 gap-2 text-center">
                {([["Restaurants", t.restaurants], ["Dishes", t.foods], ["People", t.users], ["Orders", t.orders]] as const).map(([k, v]) => (
                  <div key={k} className="rounded-2xl bg-ink/5 py-3">
                    <dd className="text-2xl font-extrabold tabular-nums">{v}</dd>
                    <dt className="text-xs text-moss">{k}</dt>
                  </div>
                ))}
              </dl>
              <div className="mt-5 flex flex-wrap gap-2">
                <a className="btn-ink btn-sm" href={tenantUrl(t.slug)} target="_blank" rel="noreferrer">Open storefront</a>
                <button className="btn-ghost btn-sm" onClick={() => toggle(t)}>{t.active ? "Suspend" : "Reactivate"}</button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="New tenant" wide>
        <form onSubmit={create} className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="t-name">Marketplace name</label><input id="t-name" className="input" required value={form.name} onChange={set("name")} /></div>
          <div><label className="label" htmlFor="t-slug">Sub-domain</label><input id="t-slug" className="input" required pattern="[a-z0-9][a-z0-9-]{1,40}" placeholder="pokhara" value={form.slug} onChange={set("slug")} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="t-tag">Tagline</label><input id="t-tag" className="input" value={form.tagline} onChange={set("tagline")} /></div>
          <div><label className="label" htmlFor="t-color">Brand colour</label><input id="t-color" type="color" className="h-[46px] w-full cursor-pointer rounded-xl border border-ink/20 bg-white p-1" value={form.brandColor} onChange={set("brandColor")} /></div>
          <div><label className="label" htmlFor="t-cur">Currency symbol</label><input id="t-cur" className="input" maxLength={4} required value={form.currencySymbol} onChange={set("currencySymbol")} /></div>
          <div><label className="label" htmlFor="t-lat">Map centre latitude</label><input id="t-lat" type="number" step="any" className="input" value={form.centerLat} onChange={set("centerLat")} /></div>
          <div><label className="label" htmlFor="t-lng">Map centre longitude</label><input id="t-lng" type="number" step="any" className="input" value={form.centerLng} onChange={set("centerLng")} /></div>
          <div className="border-t border-ink/10 pt-4 sm:col-span-2"><p className="font-bold">First admin account</p></div>
          <div><label className="label" htmlFor="t-an">Name</label><input id="t-an" className="input" required value={form.adminName} onChange={set("adminName")} /></div>
          <div><label className="label" htmlFor="t-ae">Email</label><input id="t-ae" type="email" className="input" required value={form.adminEmail} onChange={set("adminEmail")} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="t-ap">Temporary password</label><input id="t-ap" className="input" required minLength={8} value={form.adminPassword} onChange={set("adminPassword")} /></div>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 sm:col-span-2">{error}</p>}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-brand" disabled={busy}>{busy ? "Creating…" : "Create tenant"}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
