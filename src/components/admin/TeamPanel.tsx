import { Who } from "@/components/people/Who";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { POSITION_ROLES, ROLE_HINTS, ROLE_LABELS, TECHNICAL_ROLES, WORKSPACE_ROLES, type StaffRole } from "@/hooks/useMyRoles";
import { PASSWORD_HINT, suggestPassword } from "@/lib/password";
import { Button } from "@/components/ui/button";
import { KeyRound, Pencil, Plus, Trash2, Users, X } from "lucide-react";

type Member = {
  id: string;
  user_id: string;
  email: string;
  display_name: string | null;
  title: string | null;
  created_at: string;
  roles: StaffRole[];
};

const lbl = "eyebrow text-ink-faint";
const input = "field mt-2 min-h-11 text-base";

function RoleChecks({ value, onChange }: { value: StaffRole[]; onChange: (r: StaffRole[]) => void }) {
  const group = (title: string, roles: StaffRole[]) => <div><div className={`${lbl} mb-2`}>{title}</div><div className="grid gap-2 sm:grid-cols-2">{roles.map((r) => (
    <label key={r} className="press flex cursor-pointer items-start gap-3 rounded-md border border-rule bg-paper-sunken p-3 hover:border-signal/50">
      <input type="checkbox" checked={value.includes(r)} onChange={(e) => onChange(e.target.checked ? [...value, r] : value.filter((x) => x !== r))} className="mt-1 accent-current" />
      <span><span className="text-sm font-semibold">{ROLE_LABELS[r]}</span><span className="block text-xs text-muted-foreground mt-1">{ROLE_HINTS[r]}</span></span>
    </label>
  ))}</div></div>;
  return (
    <div className="space-y-5">
      {group("Positions", POSITION_ROLES)}
      {group("Workspace access", WORKSPACE_ROLES)}
      {group("Approval authority", TECHNICAL_ROLES)}
      <p className="text-xs text-ink-faint">Every internal account automatically receives Team member access and can read the Content Pipeline.</p>
    </div>
  );
}

export default function TeamPanel() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ email: "", display_name: "", title: "", password: "", roles: [] as StaffRole[] });
  const [editing, setEditing] = useState<string | null>(null);
  const [editRoles, setEditRoles] = useState<StaffRole[]>([]);

  const call = async (body: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke("admin-users", { body });
    if (error) {
      const msg = (data as any)?.error || error.message || "Request failed";
      throw new Error(msg);
    }
    if ((data as any)?.error) throw new Error((data as any).error);
    return data as any;
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await call({ action: "list" });
      setMembers(res.members ?? []);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    setBusy(true);
    try {
      const res = await call({ action: "create", ...form });
      toast.success(
        res?.reused
          ? "That email already had an account, it now uses this password and access."
          : "Team member created"
      );
      setForm({ email: "", display_name: "", title: "", password: "", roles: [] });
      setShowNew(false);
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };


  const saveRoles = async (m: Member) => {
    setBusy(true);
    try {
      await call({ action: "set_roles", user_id: m.user_id, roles: editRoles });
      toast.success("Access updated");
      setEditing(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const editTitle = async (m: Member) => {
    const title = prompt(`Job title for ${m.display_name || m.email}:`, m.title ?? "");
    if (title === null) return;
    try {
      await call({ action: "set_profile", user_id: m.user_id, title });
      toast.success("Title updated");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const resetPassword = async (m: Member) => {
    const password = prompt(`New password for ${m.email} (min 8 characters):`);
    if (!password) return;
    try {
      await call({ action: "reset_password", user_id: m.user_id, password });
      toast.success("Password updated, share it with them directly.");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const remove = async (m: Member) => {
    if (!confirm(`Remove ${m.email}? Their account and access are deleted permanently.`)) return;
    try {
      await call({ action: "delete", user_id: m.user_id });
      toast.success("Member removed");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow text-signal">Website access</p>
          <h2 className="mt-1 text-2xl font-bold">Team</h2>
        <p className="text-sm text-muted-foreground max-w-xl">
          Job titles describe people. Positions decide their dashboard and workspace access; only the System Administrator can change them.
        </p>
        </div>
        <Button variant={showNew ? "outline" : "default"} onClick={() => setShowNew((s) => !s)}>
          {showNew ? <><X /> Close</> : <><Plus /> New member</>}
        </Button>
      </div>

      {showNew && (
        <div className="space-y-5 rounded-md border border-rule bg-paper-raised p-4 sm:p-5">
          <div className="grid gap-5 md:grid-cols-3">
            <div>
              <div className={lbl}>Email</div>
              <input
                className={input}
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="name@site99ug.com"
              />
            </div>
            <div>
              <div className={lbl}>Name</div>
              <input
                className={input}
                value={form.display_name}
                onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                placeholder="Full name"
              />
            </div>
            <div>
              <div className={lbl}>Job title</div>
              <input
                className={input}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Head of Production"
              />
            </div>
            <div>
              <div className={lbl}>Password</div>
              <input
                className={input}
                type="text"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="min 8 characters"
              />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button
                  type="button" variant="outline" size="sm"
                  onClick={() => setForm({ ...form, password: suggestPassword() })}
                >
                  Suggest
                </Button>
                {form.password && (
                  <Button
                    type="button" variant="outline" size="sm"
                    onClick={async () => {
                      await navigator.clipboard.writeText(form.password);
                      toast.success("Password copied");
                    }}
                  >
                    Copy
                  </Button>
                )}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{PASSWORD_HINT}</p>
            </div>

          </div>
          <div>
            <div className={`${lbl} mb-3`}>Positions and access</div>
            <RoleChecks value={form.roles} onChange={(roles) => setForm({ ...form, roles })} />
          </div>
          <Button
            disabled={busy}
            onClick={create}
          >
            {busy ? "Creating…" : "Create account"}
          </Button>
        </div>
      )}

      {([
        ["Staff accounts", members.filter((m) => !m.roles.some((r) => ["client","resident"].includes(r as string))), "No staff accounts yet."],
        ["Client accounts", members.filter((m) => m.roles.some((r) => ["client","resident"].includes(r as string))), "No client accounts here. Client portal logins are managed from each client's Accounts tab."],
      ] as const).map(([title, list, emptyMsg]) => (
      <div key={title} className="mt-6">
      <div className={`${lbl} mb-2`}>{title} · {list.length}</div>
      <div className="overflow-hidden rounded-md border border-rule bg-paper-raised">
        <div className="hidden md:grid grid-cols-[1.4fr_1.6fr_auto] gap-4 px-4 py-3 border-b border-border bg-secondary/40">
          <span className={lbl}>Member</span>
          <span className={lbl}>Access</span>
          <span className={lbl}>Actions</span>
        </div>
        {loading && <p className="p-4 mono text-xs text-muted-foreground">Loading…</p>}
        {!loading && !list.length && (
          <p className="p-4 mono text-xs text-muted-foreground">{emptyMsg}</p>
        )}
        {list.map((m) => (
          <div key={m.id} className="border-b border-border last:border-0">
            <div className="grid md:grid-cols-[1.4fr_1.6fr_auto] gap-3 px-4 py-4 items-start">
              <div className="min-w-0">
                <Who id={m.user_id} name={m.display_name || m.email} className="block truncate text-sm" />
                {m.title && <div className="text-xs text-muted-foreground truncate">{m.title}</div>}
                <div className="mono text-[11px] text-muted-foreground truncate">{m.email}</div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {m.roles.length ? (
                  m.roles.map((r) => (
                    <span
                      key={r}
                    className="rounded-sm border border-rule bg-paper-sunken px-2 py-1 text-[10px] font-medium"
                    >
                      {ROLE_LABELS[r] ?? r}
                    </span>
                  ))
                ) : (
                  <span className="mono text-[10px] text-muted-foreground">No access</span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline" size="sm"
                  onClick={() => {
                    setEditing(editing === m.user_id ? null : m.user_id);
                    setEditRoles(m.roles);
                  }}
                >
                  {editing === m.user_id ? <><X /> Close</> : <><Users /> Edit access</>}
                </Button>
                <Button variant="ghost" size="icon-sm" title="Edit job title" aria-label={`Edit ${m.display_name || m.email}'s job title`} onClick={() => editTitle(m)}><Pencil /></Button>
                <Button variant="ghost" size="icon-sm" title="Reset password" aria-label={`Reset ${m.display_name || m.email}'s password`} onClick={() => resetPassword(m)}><KeyRound /></Button>
                <Button variant="ghost" size="icon-sm" title="Remove member" aria-label={`Remove ${m.display_name || m.email}`} onClick={() => remove(m)}><Trash2 /></Button>
              </div>
            </div>
            {editing === m.user_id && (
              <div className="px-4 pb-5 space-y-4">
                <RoleChecks value={editRoles} onChange={setEditRoles} />
                <Button
                  disabled={busy}
                  onClick={() => saveRoles(m)}
                >
                  {busy ? "Saving…" : "Save access"}
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
      </div>
      ))}
    </div>
  );
}
