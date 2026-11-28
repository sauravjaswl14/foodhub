"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errMsg } from "@/lib/client/api";
import { toast } from "@/lib/client/stores";
import { Spinner } from "../ui";

type S = {
  name: string;
  tagline: string;
  brandColor: string;
  currencySymbol: string;
  deliveryFee: number;
  taxRatePercent: number;
  centerLat: number;
  centerLng: number;
};

export function SettingsPanel() {
  const router = useRouter();
  const [s, setS] = useState<S | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ item: S }>("/api/manage/settings").then((r) => setS(r.item)).catch((e) => toast.error(errMsg(e)));
  }, []);

  if (!s) return <div className="grid place-items-center py-20"><Spinner /></div>;
  const set = <K extends keyof S>(k: K, v: S[K]) => setS({ ...s, [k]: v });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/manage/settings", { method: "PATCH", body: s });
      toast.ok("Settings saved");
      router.refresh(); // re-read tenant theme, name and fees
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-3xl font-extrabold">Storefront settings</h2>
        <p className="mt-1 text-moss">Branding, currency and fees for this marketplace.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="s-name">Marketplace name</label>
          <input id="s-name" className="input" required value={s.name} onChange={(e) => set("name", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="s-color">Brand colour</label>
          <div className="flex gap-2">
            <input id="s-color" type="color" className="h-[46px] w-16 cursor-pointer rounded-xl border border-ink/20 bg-white p-1" value={s.brandColor} onChange={(e) => set("brandColor", e.target.value)} />
            <input className="input" aria-label="Brand colour hex" value={s.brandColor} onChange={(e) => set("brandColor", e.target.value)} />
          </div>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="s-tag">Tagline</label>
          <input id="s-tag" className="input" value={s.tagline} onChange={(e) => set("tagline", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="s-cur">Currency symbol</label>
          <input id="s-cur" className="input" required maxLength={4} value={s.currencySymbol} onChange={(e) => set("currencySymbol", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="s-del">Delivery fee</label>
          <input id="s-del" type="number" step="any" min={0} className="input" value={s.deliveryFee} onChange={(e) => set("deliveryFee", Number(e.target.value))} />
        </div>
        <div>
          <label className="label" htmlFor="s-tax">Tax rate (%)</label>
          <input id="s-tax" type="number" step="any" min={0} max={50} className="input" value={s.taxRatePercent} onChange={(e) => set("taxRatePercent", Number(e.target.value))} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="s-lat">Map centre lat</label>
            <input id="s-lat" type="number" step="any" className="input" value={s.centerLat} onChange={(e) => set("centerLat", Number(e.target.value))} />
          </div>
          <div>
            <label className="label" htmlFor="s-lng">lng</label>
            <input id="s-lng" type="number" step="any" className="input" value={s.centerLng} onChange={(e) => set("centerLng", Number(e.target.value))} />
          </div>
        </div>
      </div>
      <button className="btn-brand" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
    </form>
  );
}
