/**
 * Everything across the business that is waiting for somebody to sign it off.
 * One shape for every kind of approval, so a single page can show them all.
 */
import { supabase } from "@/integrations/supabase/client";
import { REVIEW_KIND_LABEL, setReview, type ReviewTable } from "@/lib/strategy";
import { decideRuntimeTask, loadRuntimeTasks } from "@/lib/adminWorkflows";

export type ApprovalKind =
  | "cash_request"
  | "payment_line"
  | "loan"
  | "strategy"
  | "content"
  | "contract"
  | "workflow";

/** Content sign-offs are paused; flip to true (and the database switch) to bring them back. */
export const CONTENT_APPROVALS_ENABLED = false;

export const KIND_LABEL: Record<ApprovalKind, string> = {
  cash_request: "Cash request",
  payment_line: "Payment",
  loan: "Loan",
  strategy: "Strategy",
  content: "Content",
  contract: "Contract",
  workflow: "Workflow",
};

export type ApprovalAction = {
  label: string;
  /** a note or reason is asked for first */
  ask?: string;
  ghost?: boolean;
  run: (note?: string) => Promise<void>;
};

export type ApprovalItem = {
  /** plain-English reason this is not yours to decide, when that applies */
  blocked?: string | null;
  id: string;
  kind: ApprovalKind;
  /** what has to be done, in plain words */
  move: string;
  title: string;
  detail?: string | null;
  amount?: number | null;
  /** who this is about — person or client */
  who?: string | null;
  /** who has to act, e.g. "Managing Director" */
  waitingOn: string;
  /** true when the signed-in person is the one holding it up */
  mine: boolean;
  since: string | null;
  to: string;
  actions: ApprovalAction[];
  /** the record behind this approval, so the approver can read everything before deciding */
  entity?: { table: string; id: string; instanceId?: string };
};

export type DecidedItem = {
  id: string;
  kind: ApprovalKind;
  title: string;
  outcome: string;
  tone: "lime" | "stop" | "neutral";
  when: string | null;
  to?: string;
};

/** False when this person's role cannot open a page, so no button ever leads back to the dashboard. */
export const canOpenPage = (to: string, d: { finance: boolean; legal: boolean; sales: boolean }) => (/^\/app\/finance(?!\/(requests|production-fund))/.test(to) ? d.finance : /^\/app\/legal/.test(to) ? d.legal : /^\/app\/sales/.test(to) ? d.sales : true);
/** Where each kind of record lives, so "Open" takes you to the real thing. */
export function routeForEntity(entityType: string, id?: string | null): string {
  switch (entityType) {
    case "cash_request": return "/app/finance/requests";
    case "loan": return "/app/finance/loans";
    case "payment_line": case "payment_run": return "/app/finance/monthly";
    case "invoice": return "/app/finance/invoices";
    case "content_item": return id ? `/app/content/${id}` : "/app/content";
    case "sales_offer": case "sales_opportunity": return "/app/sales";
    case "contract": case "contracts": case "resident_contract": return "/app/legal/contracts";
    case "strategy_maps": case "strategy_map_versions": case "client_goals": case "client_targets": case "client_plans":
      return "/app/strategy/approvals";
    default: return "/app/approvals";
  }
}

const TABLE_FOR: Record<string, string> = {
  cash_request: "cash_requests", loan: "loans", payment_line: "payment_run_lines", payment_run: "payment_runs",
  invoice: "invoices", content_item: "content_items", sales_offer: "sales_offers", sales_opportunity: "sales_opportunities",
  contract: "contracts", resident_contract: "resident_contracts",
};

export type ApprovalContext = {
  userId: string | null;
  isFounder: boolean;
  isMd: boolean;
  canApproveStrategy: boolean;
  canSeeFinance: boolean;
  /** every role the signed-in person holds */
  roles?: string[];
};

const nameMap = (rows: { user_id: string; display_name: string | null; email: string | null }[]) => {
  const m: Record<string, string> = {};
  rows.forEach((r) => (m[r.user_id] = r.display_name || r.email || "Team member"));
  return m;
};

export async function loadApprovals(ctx: ApprovalContext): Promise<{ items: ApprovalItem[]; decided: DecidedItem[] }> {
  const [team, residents, requests, lines, runs, loans, content, goals, targets, maps, plans, versions, runtime] =
    await Promise.all([
      supabase.from("team_members").select("user_id, display_name, email"),
      supabase.from("residents").select("id, name"),
      supabase.from("cash_requests").select("*").order("created_at", { ascending: false }).limit(200),
      supabase.from("payment_run_lines").select("*").eq("status", "pending"),
      supabase.from("payment_runs").select("id, month, status"),
      supabase.from("loans").select("*").order("created_at", { ascending: false }).limit(100),
      supabase
        .from("content_items")
        .select("id, ref_no, title, stage, resident_id, updated_at")
        .in("stage", ["Idea", "Review"]),
      supabase.from("client_goals").select("id, resident_id, title, review_state, submitted_at, review_note"),
      supabase.from("client_targets").select("id, resident_id, metric, month, review_state, submitted_at, review_note"),
      supabase.from("strategy_maps").select("id, resident_id, title, version, review_state, submitted_at, review_note"),
      supabase.from("client_plans").select("id, resident_id, review_state, submitted_at, review_note"),
      supabase.from("strategy_map_versions").select("id, resident_id, version, review_state, submitted_at, review_note"),
      loadRuntimeTasks(),
    ]);
  const { data: finished } = await supabase
    .from("approval_instances")
    .select("id, title, entity_type, entity_id, status, completed_at, updated_at")
    .neq("status", "active")
    .order("updated_at", { ascending: false })
    .limit(40);

  const people = nameMap((team.data ?? []) as { user_id: string; display_name: string | null; email: string | null }[]);
  const clients: Record<string, string> = {};
  ((residents.data ?? []) as { id: string; name: string }[]).forEach((r) => (clients[r.id] = r.name));
  const runMonth: Record<string, string> = {};
  ((runs.data ?? []) as { id: string; month: string }[]).forEach((r) => (runMonth[r.id] = r.month));

  const items: ApprovalItem[] = [];
  const decided: DecidedItem[] = [];
  const runtimeEntities = new Set(runtime.map((t) => {
    const i = t.approval_instances;
    return i ? `${i.entity_type}:${i.entity_id}` : "";
  }));
  // Anything that already went through a workflow is not re-listed by the older checks.
  ((finished ?? []) as { entity_type: string; entity_id?: string }[]).forEach((f) => f.entity_id && runtimeEntities.add(`${f.entity_type}:${f.entity_id}`));

  const myRoles = new Set(ctx.roles ?? []);
  runtime.forEach((t) => {
    const i = t.approval_instances;
    if (!i) return;
    // Content is decided in the Content Pipeline, never here.
    if (i.entity_type === "content_item") return;
    // Only yours when the step names you, or names a role you actually hold.
    const forMe =
      t.assigned_user_id === ctx.userId ||
      (!t.assigned_user_id && Boolean(t.assigned_role) && myRoles.has(String(t.assigned_role)));
    const ownRequest = i.requester_id === ctx.userId && t.exclude_requester !== false;
    // Founders and the System Admin can sign off any step, even their own requests.
    const mine = ctx.isFounder || (forMe && !ownRequest);
    items.push({
      id: `workflow-${t.id}`,
      kind: "workflow",
      move: t.node_label,
      title: i.title,
      detail: i.detail,
      amount: i.amount,
      blocked: !mine && forMe && ownRequest ? "You raised this, so someone else has to sign it off." : null,
      entity: { table: TABLE_FOR[i.entity_type] ?? i.entity_type, id: String(i.entity_id ?? ""), instanceId: i.id },
      waitingOn: t.assigned_role ? String(t.assigned_role).replace(/_/g, " ") : "assigned person",
      mine,
      since: t.created_at,
      to: routeForEntity(i.entity_type, i.entity_id),
      actions: mine ? [
        { label: "Approve", run: () => decideRuntimeTask(t.id, "approved") },
        { label: "Send back", ghost: true, ask: "What should change?", run: (note) => decideRuntimeTask(t.id, "changes_requested", note) },
        { label: "Reject", ghost: true, ask: "Why is this being rejected?", run: (note) => decideRuntimeTask(t.id, "rejected", note) },
      ] : [],
    });
  });

  /* ---------- money asked for ---------- */
  type Req = {
    id: string;
    requester: string;
    amount_ugx: number;
    purpose: string;
    status: string;
    created_at: string;
    updated_at: string | null;
    resident_id: string | null;
  };
  ((requests.data ?? []) as unknown as Req[]).forEach((r) => {
    if (runtimeEntities.has(`cash_request:${r.id}`)) return;
    const mineToDecide =
      ctx.isFounder ||
      (r.requester !== ctx.userId && r.status === "submitted" && ctx.isMd);
    if (r.status === "submitted" || r.status === "md_approved") {
      items.push({
        id: `cash-${r.id}`,
        kind: "cash_request",
        move: r.status === "submitted" ? "Approve or decline this request" : "Second sign-off needed",
        title: r.purpose,
        detail: `Asked by ${people[r.requester] ?? "a team member"}`,
        amount: r.amount_ugx,
        who: r.resident_id ? clients[r.resident_id] : null,
        waitingOn: r.status === "submitted" ? "Managing Director" : "Founder",
        mine: mineToDecide,
        since: r.created_at,
        to: "/app/finance/requests",
        entity: { table: "cash_requests", id: r.id },
        actions: mineToDecide
          ? [
              {
                label: "Approve",
                run: async () => {
                  const { error } = await supabase.rpc("approve_cash_request", { _id: r.id });
                  if (error) throw error;
                },
              },
              {
                label: "Decline",
                ghost: true,
                ask: "Why is this being declined?",
                run: async (note) => {
                  const { error } = await supabase.rpc("decline_cash_request", { _id: r.id, _reason: note ?? "" });
                  if (error) throw error;
                },
              },
            ]
          : [],
      });
    } else if (["approved", "declined", "paid"].includes(r.status)) {
      decided.push({
        id: `cash-${r.id}`,
        kind: "cash_request",
        title: r.purpose,
        outcome: r.status === "declined" ? "Declined" : r.status === "paid" ? "Paid" : "Approved",
        tone: r.status === "declined" ? "stop" : "lime",
        when: r.updated_at ?? r.created_at,
        to: "/app/finance/requests",
      });
    }
  });

  /* ---------- monthly payment lines ---------- */
  type Line = { id: string; run_id: string; payee_name: string; amount_ugx: number; created_at: string; note: string | null };
  ((lines.data ?? []) as unknown as Line[]).forEach((l) => {
    items.push({
      id: `line-${l.id}`,
      kind: "payment_line",
      move: "Clear this payment or put it on hold",
      title: l.payee_name,
      detail: runMonth[l.run_id] ? `Monthly run · ${runMonth[l.run_id].slice(0, 7)}` : "Monthly run",
      amount: l.amount_ugx,
      who: null,
      waitingOn: "Founder",
      mine: ctx.isFounder,
      since: l.created_at,
      to: "/app/finance/monthly",
      entity: { table: "payment_run_lines", id: l.id },
      actions: ctx.isFounder
        ? [
            {
              label: "Clear",
              run: async () => {
                const { error } = await supabase.rpc("approve_payment_run", { _run_id: l.run_id, _line_ids: [l.id] });
                if (error) throw error;
              },
            },
            {
              label: "Hold",
              ghost: true,
              run: async () => {
                const { error } = await supabase.rpc("hold_payment_line", { _line_id: l.id });
                if (error) throw error;
              },
            },
          ]
        : [],
    });
  });

  /* ---------- loans ---------- */
  type Loan = {
    id: string;
    counterparty_name: string;
    principal_ugx: number;
    status: string;
    purpose: string | null;
    created_at: string;
    direction: string;
  };
  ((loans.data ?? []) as unknown as Loan[]).forEach((l) => {
    if (runtimeEntities.has(`loan:${l.id}`)) return;
    if (l.status !== "pending_approval") return;
    items.push({
      id: `loan-${l.id}`,
      kind: "loan",
      move: "Approve this loan",
      title: `${l.direction === "out" ? "Lending to" : "Borrowing from"} ${l.counterparty_name}`,
      detail: l.purpose,
      amount: l.principal_ugx,
      who: null,
      waitingOn: "Founder",
      mine: ctx.isFounder,
      since: l.created_at,
      to: "/app/finance/loans",
      entity: { table: "loans", id: l.id },
      actions: ctx.isFounder
        ? [
            {
              label: "Approve",
              run: async () => {
                const { error } = await supabase.from("loans").update({ status: "active" }).eq("id", l.id);
                if (error) throw error;
              },
            },
          ]
        : [],
    });
  });

  /* ---------- client contracts waiting on a Founder ---------- */
  {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: pending } = await (supabase.from("resident_contracts") as any)
      .select("id, title, resident_id, monthly_retainer_ugx, months, value_ugx, submitted_at")
      .eq("approval_state", "submitted");
    ((pending ?? []) as { id: string; title: string; resident_id: string; monthly_retainer_ugx: number | null; months: number | null; value_ugx: number | null; submitted_at: string | null }[]).forEach((c) => {
      items.push({
        id: `contract-${c.id}`,
        kind: "contract",
        move: "Approve this client contract",
        title: c.title,
        detail: c.monthly_retainer_ugx ? `${c.monthly_retainer_ugx.toLocaleString()} UGX a month x ${c.months ?? 1} months` : null,
        amount: c.value_ugx,
        who: clients[c.resident_id] ?? null,
        waitingOn: "Founder",
        mine: ctx.isFounder,
        since: c.submitted_at,
        to: `/app/residents/${c.resident_id}`,
        entity: { table: "resident_contracts", id: c.id },
        actions: ctx.isFounder
          ? [
              {
                label: "Approve",
                run: async () => {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const { error } = await (supabase.rpc as any).call(supabase, "approve_contract", { _id: c.id });
                  if (error) throw error;
                },
              },
              {
                label: "Send back",
                ghost: true,
                ask: "What should Legal change?",
                run: async (note?: string) => {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const { error } = await (supabase.rpc as any).call(supabase, "return_contract", { _id: c.id, _note: note ?? "" });
                  if (error) throw error;
                },
              },
            ]
          : [],
      });
    });
  }

  /* ---------- content sign-off (switched off for now) ---------- */
  type Item = { id: string; ref_no: number; title: string; stage: string; resident_id: string | null; updated_at: string };
  ((content.data ?? []) as unknown as Item[]).forEach((c) => {
    if (!CONTENT_APPROVALS_ENABLED) return;
    if (runtimeEntities.has(`content_item:${c.id}`)) return;
    const next = c.stage === "Idea" ? "Approved" : "Handover";
    items.push({
      id: `content-${c.id}`,
      kind: "content",
      move: c.stage === "Idea" ? "Approve this idea" : "Sign off the edit",
      title: c.title,
      detail: `SITE-${String(c.ref_no).padStart(4, "0")} · ${c.stage}`,
      who: c.resident_id ? clients[c.resident_id] : null,
      waitingOn: "Founder",
      mine: ctx.isFounder,
      since: c.updated_at,
      to: `/app/content/${c.ref_no}`,
      actions: ctx.isFounder
        ? [
            {
              label: c.stage === "Idea" ? "Approve" : "Sign off",
              run: async () => {
                const { error } = await supabase.from("content_items").update({ stage: next }).eq("id", c.id);
                if (error) throw error;
              },
            },
            {
              label: "Reject",
              ghost: true,
              run: async () => {
                const { error } = await supabase.from("content_items").update({ stage: "Rejected" }).eq("id", c.id);
                if (error) throw error;
              },
            },
          ]
        : [],
    });
  });

  /* ---------- strategy ---------- */
  const pushStrategy = (table: ReviewTable, row: Record<string, unknown>, what: string) => {
    if (runtimeEntities.has(`${table}:${row.id}`)) return;
    const state = String(row.review_state ?? "draft");
    const rid = (row.resident_id as string) ?? null;
    if (state === "submitted") {
      items.push({
        id: `${table}-${row.id}`,
        kind: "strategy",
        move: `Approve ${REVIEW_KIND_LABEL[table].toLowerCase()}`,
        title: what,
        detail: REVIEW_KIND_LABEL[table],
        who: rid ? clients[rid] : null,
        waitingOn: "Founder",
        mine: ctx.canApproveStrategy || ctx.isFounder,
        since: (row.submitted_at as string) ?? null,
        to: rid ? `/app/residents/${rid}/strategy` : "/app/strategy/approvals",
        entity: { table, id: String(row.id) },
        actions: ctx.canApproveStrategy || ctx.isFounder
          ? [
              {
                label: "Approve",
                run: async () => {
                  await setReview(table, String(row.id), "approved", null);
                },
              },
              {
                label: "Send back",
                ghost: true,
                ask: "What should change?",
                run: async (note) => {
                  await setReview(table, String(row.id), "changes_requested", note ?? null);
                },
              },
            ]
          : [],
      });
    } else if (state === "approved" || state === "changes_requested") {
      decided.push({
        id: `${table}-${row.id}`,
        kind: "strategy",
        title: what,
        outcome: state === "approved" ? "Approved" : "Sent back",
        tone: state === "approved" ? "lime" : "stop",
        when: (row.submitted_at as string) ?? null,
        to: rid ? `/app/residents/${rid}/strategy` : "/app/strategy/approvals",
      });
    }
  };

  ((goals.data ?? []) as Record<string, unknown>[]).forEach((g) => pushStrategy("client_goals", g, String(g.title)));
  ((targets.data ?? []) as Record<string, unknown>[]).forEach((t) =>
    pushStrategy("client_targets", t, `${t.metric} · ${String(t.month).slice(0, 7)}`)
  );
  ((maps.data ?? []) as Record<string, unknown>[]).forEach((m) =>
    pushStrategy("strategy_maps", m, `${m.title} (v${m.version})`)
  );
  ((plans.data ?? []) as Record<string, unknown>[]).forEach((p) => pushStrategy("client_plans", p, "Whole client plan"));
  ((versions.data ?? []) as Record<string, unknown>[]).forEach((v) =>
    pushStrategy("strategy_map_versions", v, `Map version ${v.version}`)
  );

  const OUTCOME: Record<string, [string, DecidedItem["tone"]]> = {
    approved: ["Approved", "lime"],
    rejected: ["Rejected", "stop"],
    changes_requested: ["Sent back", "stop"],
    cancelled: ["Cancelled", "neutral"],
  };
  ((finished ?? []) as { id: string; title: string; entity_type: string; entity_id: string | null; status: string; completed_at: string | null; updated_at: string }[]).forEach((f) => {
    const [outcome, tone] = OUTCOME[f.status] ?? ["Closed", "neutral"];
    decided.push({ id: `wf-${f.id}`, kind: "workflow", title: f.title, outcome, tone, when: f.completed_at ?? f.updated_at, to: routeForEntity(f.entity_type, f.entity_id) });
  });
  const seen = new Set<string>();
  const uniqueDecided = decided.filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true)));
  decided.length = 0;
  decided.push(...uniqueDecided);

  items.sort((a, b) => (a.since ?? "").localeCompare(b.since ?? ""));
  decided.sort((a, b) => (b.when ?? "").localeCompare(a.when ?? ""));

  return { items, decided: decided.slice(0, 40) };
}

/** How long something has been sitting, in plain words. */
export function waitingFor(since: string | null): string {
  if (!since) return "just now";
  const days = Math.floor((Date.now() - Date.parse(since)) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "1 day";
  return `${days} days`;
}
