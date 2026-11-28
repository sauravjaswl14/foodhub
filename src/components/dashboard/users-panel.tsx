"use client";

import { useState } from "react";
import { api, errMsg } from "@/lib/client/api";
import { toast } from "@/lib/client/stores";
import { ROLE_LABEL, type Role } from "@/lib/enums";
import { timeAgo } from "@/lib/format";
import { Empty, Modal, Spinner } from "../ui";
import { useResource } from "./use-resource";

type U = { id: string; name: string; email: string; phone: string | null; role: Role; active: boolean; createdAt: string };
const ROLES: Exclude<Role, "SUPER_ADMIN">[] = ["ADMIN", "OWNER", "RIDER", "CUSTOMER"];

export function UsersPanel({ meId }: { meId: string }) {
  const { items, loading, reload } = useResource<U>("/api/manage/users");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", role: "OWNER" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"ALL" | Role>("ALL");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/manage/users", { method: "POST", body: form });
      toast.ok("User created");
      setOpen(false);
      setForm({ name: "", email: "", password: "", phone: "", role: "OWNER" });
      reload();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  async function patch(u: U, body: Record<string, unknown>, msg: string) {
    try {
      await api(`/api/manage/users/${u.id}`, { method: "PATCH", body });
      toast.ok(msg);
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  }

  const shown = filter === "ALL" ? items : items.filter((u) => u.role === filter);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl font-extrabold">People</h2>
          <p className="mt-1 max-w-xl text-moss">Create restaurant owners and riders, and switch accounts off. Customers sign themselves up.</p>
        </div>
        <button className="btn-brand" onClick={() => setOpen(true)}>Add user</button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {(["ALL", ...ROLES] as const).map((r) => (
          <button key={r} aria-pressed={filter === r} onClick={() => setFilter(r)} className={`chip ${filter === r ? "!border-ink !bg-ink !text-paper" : ""}`}>
            {r === "ALL" ? "Everyone" : ROLE_LABEL[r]}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid place-items-center py-16"><Spinner /></div>
      ) : shown.length === 0 ? (
        <Empty emoji="👥" title="No one here yet" />
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-ink/10 bg-sheet">
          <table className="w-full min-w-[720px] text-left text-[15px]">
            <thead>
              <tr className="border-b border-ink/10 text-sm text-moss">
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((u) => (
                <tr key={u.id} className="border-b border-ink/5 last:border-0">
                  <td className="px-4 py-3">
                    <div className="font-bold">{u.name}{u.id === meId && <span className="ml-2 text-xs text-moss">(you)</span>}</div>
                    <div className="text-sm text-moss">{u.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      className="input !w-40 !py-1.5 text-sm"
                      value={u.role}
                      disabled={u.id === meId}
                      aria-label={`Role for ${u.name}`}
                      onChange={(e) => patch(u, { role: e.target.value }, "Role updated")}
                    >
                      {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-moss">{timeAgo(u.createdAt)}</td>
                  <td className="px-4 py-3">
                    <span className={`chip ${u.active ? "" : "!border-red-300 !text-red-700"}`}>{u.active ? "Active" : "Disabled"}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button
                      className="btn-ghost btn-sm"
                      onClick={() => {
                        const p = prompt(`New password for ${u.name} (min 8 characters)`);
                        if (p) patch(u, { password: p }, "Password reset – they were signed out");
                      }}
                    >
                      Reset password
                    </button>{" "}
                    <button
                      className="btn-ghost btn-sm"
                      disabled={u.id === meId}
                      onClick={() => patch(u, { active: !u.active }, u.active ? "Account disabled" : "Account enabled")}
                    >
                      {u.active ? "Disable" : "Enable"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Add user">
        <form onSubmit={create} className="space-y-4">
          <div>
            <label className="label" htmlFor="u-name">Full name</label>
            <input id="u-name" className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="u-email">Email</label>
            <input id="u-email" type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="u-role">Role</label>
              <select id="u-role" className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="u-phone">Phone</label>
              <input id="u-phone" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="u-pass">Temporary password</label>
            <input id="u-pass" className="input" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-brand" disabled={busy}>{busy ? "Creating…" : "Create user"}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
