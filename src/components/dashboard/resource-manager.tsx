"use client";

import { useState, type ReactNode } from "react";
import { api, ApiClientError, errMsg } from "@/lib/client/api";
import { toast } from "@/lib/client/stores";
import { Empty, Modal, Spinner } from "../ui";

export type FieldDef = {
  name: string;
  label: string;
  type: "text" | "number" | "textarea" | "select" | "checkbox" | "url";
  options?: { value: string; label: string }[];
  required?: boolean;
  step?: string;
  hint?: string;
  full?: boolean;
  placeholder?: string;
};

type Row = { id: string } & Record<string, unknown>;

export type ManagerProps<T extends Row> = {
  title: string;
  singular: string;
  endpoint: string;
  items: T[];
  loading: boolean;
  reload: () => void | Promise<void>;
  fields: FieldDef[];
  defaults: Record<string, unknown>;
  columns: { header: string; render: (row: T) => ReactNode; className?: string }[];
  canEdit?: (row: T) => boolean;
  emptyHint?: string;
  intro?: string;
};

/** One CRUD screen driven entirely by config – used for categories, restaurants and foods. */
export function ResourceManager<T extends Row>({
  title,
  singular,
  endpoint,
  items,
  loading,
  reload,
  fields,
  defaults,
  columns,
  canEdit = () => true,
  emptyHint,
  intro,
}: ManagerProps<T>) {
  const [editing, setEditing] = useState<T | "new" | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  function open(row: T | "new") {
    setError(null);
    setForm(row === "new" ? { ...defaults } : Object.fromEntries(fields.map((f) => [f.name, row[f.name] ?? defaults[f.name] ?? ""])));
    setEditing(row);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {};
      for (const f of fields) {
        const v = form[f.name];
        body[f.name] = f.type === "number" ? (v === "" || v == null ? undefined : Number(v)) : f.type === "checkbox" ? !!v : v;
      }
      if (editing === "new") await api(endpoint, { method: "POST", body });
      else if (editing) await api(`${endpoint}/${editing.id}`, { method: "PATCH", body });
      toast.ok(`${singular} saved`);
      setEditing(null);
      await reload();
    } catch (err) {
      setError(errMsg(err));
      if (err instanceof ApiClientError && err.details) {
        const first = Object.entries(err.details)[0];
        if (first) setError(`${first[0]}: ${first[1][0]}`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: T) {
    if (!confirm(`Delete this ${singular.toLowerCase()}?`)) return;
    try {
      const res = await api<{ archived?: boolean }>(`${endpoint}/${row.id}`, { method: "DELETE" });
      toast.ok(res.archived ? `${singular} has orders, so it was hidden instead of deleted` : `${singular} deleted`);
      await reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  }

  const needle = q.trim().toLowerCase();
  const shown = needle ? items.filter((r) => JSON.stringify(Object.values(r)).toLowerCase().includes(needle)) : items;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl font-extrabold">{title}</h2>
          {intro && <p className="mt-1 max-w-xl text-moss">{intro}</p>}
        </div>
        <div className="flex gap-2">
          <input className="input !w-48" placeholder="Filter…" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Filter ${title}`} />
          <button className="btn-brand" onClick={() => open("new")}>
            Add {singular.toLowerCase()}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid place-items-center py-16"><Spinner /></div>
      ) : shown.length === 0 ? (
        <Empty emoji="📭" title={items.length ? "No matches" : `No ${title.toLowerCase()} yet`}>
          {items.length ? "Try a different filter." : (emptyHint ?? `Add your first ${singular.toLowerCase()}.`)}
        </Empty>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-ink/10 bg-sheet">
          <table className="w-full min-w-[640px] text-left text-[15px]">
            <thead>
              <tr className="border-b border-ink/10 text-sm text-moss">
                {columns.map((c) => (
                  <th key={c.header} className={`px-4 py-3 font-semibold ${c.className ?? ""}`}>{c.header}</th>
                ))}
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => {
                const editable = canEdit(row);
                return (
                  <tr key={row.id} className="border-b border-ink/5 last:border-0 hover:bg-butter/20">
                    {columns.map((c) => (
                      <td key={c.header} className={`px-4 py-3 align-middle ${c.className ?? ""}`}>{c.render(row)}</td>
                    ))}
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {editable ? (
                        <>
                          <button className="btn-ghost btn-sm" onClick={() => open(row)}>Edit</button>{" "}
                          <button className="btn-ghost btn-sm !border-red-300 !text-red-700 hover:!bg-red-50" onClick={() => remove(row)}>Delete</button>
                        </>
                      ) : (
                        <span className="text-sm text-moss">Managed by admin</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? `Add ${singular.toLowerCase()}` : `Edit ${singular.toLowerCase()}`} wide>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          {fields.map((f) => (
            <div key={f.name} className={f.full || f.type === "textarea" ? "sm:col-span-2" : ""}>
              {f.type === "checkbox" ? (
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-ink/15 bg-white px-3.5 py-3">
                  <input type="checkbox" className="h-5 w-5 accent-[#10281C]" checked={!!form[f.name]} onChange={(e) => setForm({ ...form, [f.name]: e.target.checked })} />
                  <span className="font-semibold">{f.label}</span>
                </label>
              ) : (
                <>
                  <label className="label" htmlFor={`f-${f.name}`}>{f.label}{f.required && <span className="text-red-600"> *</span>}</label>
                  {f.type === "textarea" ? (
                    <textarea id={`f-${f.name}`} rows={3} className="input" required={f.required} value={String(form[f.name] ?? "")} placeholder={f.placeholder} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} />
                  ) : f.type === "select" ? (
                    <select id={`f-${f.name}`} className="input" required={f.required} value={String(form[f.name] ?? "")} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}>
                      {!f.required && <option value="">None</option>}
                      {f.required && !form[f.name] && <option value="">Choose…</option>}
                      {f.options?.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`f-${f.name}`}
                      className="input"
                      type={f.type === "number" ? "number" : f.type === "url" ? "url" : "text"}
                      step={f.type === "number" ? (f.step ?? "any") : undefined}
                      required={f.required}
                      placeholder={f.placeholder}
                      value={String(form[f.name] ?? "")}
                      onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                    />
                  )}
                  {f.hint && <p className="mt-1 text-xs text-moss">{f.hint}</p>}
                </>
              )}
            </div>
          ))}

          {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 sm:col-span-2">{error}</p>}

          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
            <button className="btn-brand" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
