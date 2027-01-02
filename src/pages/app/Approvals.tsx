import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { Metric, PageHeader, StatusChip, formatUGX } from "@/components/system";
import { Button } from "@/components/ui/button";
import { useMyRoles } from "@/hooks/useMyRoles";
import ApprovalDetail from "@/components/approvals/ApprovalDetail";
import { OnboardingSignoffs } from "@/components/residents/OnboardingPanel";
import {
  KIND_LABEL,
  loadApprovals,
  waitingFor,
  type ApprovalItem,
  type DecidedItem,
  canOpenPage,
} from "@/lib/approvals";

function Row({ item, onDone }: { item: ApprovalItem; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const run = async (a: ApprovalItem["actions"][number]) => {
    let note: string | undefined;
    if (a.ask) {
      note = window.prompt(a.ask) || undefined;
      if (!note) return;
    }
    setBusy(true);
    try {
      await a.run(note);
      toast.success(`${a.label}, done.`);
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <li className="px-4 py-4 md:px-5">
    <div className="flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1 basis-full sm:basis-64">
        <div className="mb-1.5"><StatusChip value={KIND_LABEL[item.kind]} tone="neutral" /></div>
        <div className="text-[15px] font-bold">{item.move}</div>
        <div className="mt-0.5 text-sm text-ink-soft sm:truncate">
          {item.title}
          {item.who ? ` · ${item.who}` : ""}
        </div>
        <div className="mt-1 text-[13px] text-ink-soft">
          {item.detail ? `${item.detail} · ` : ""}waiting {waitingFor(item.since)}
          {item.mine ? "" : ` · with the ${item.waitingOn}`}
        </div>
        {item.blocked ? <div className="mt-1 text-[13px] text-ink-soft">{item.blocked}</div> : null}
      </div>
      {item.amount ? <span className="num text-sm">{formatUGX(item.amount)}</span> : null}
      {item.entity ? (
        <Button size="sm" variant="ghost" onClick={() => setOpen((v) => !v)}>
          {open ? "Hide details" : "Details"}
        </Button>
      ) : null}
      <Button size="sm" variant="ghost" onClick={() => navigate(item.to)}>
        Open
      </Button>
      {item.actions.map((a) => (
        <Button key={a.label} size="sm" variant={a.ghost ? "outline" : "default"} disabled={busy} onClick={() => run(a)}>
          {a.label}
        </Button>
      ))}
    </div>
    {open && item.entity ? (
      <div className="mt-4 rounded-xl border border-rule bg-paper-sunken p-4">
        <ApprovalDetail entity={item.entity} />
      </div>
    ) : null}
    </li>
  );
}

export default function Approvals() {
  const { userId, has, roles, canApproveStrategy, canSeeFinance, departments, loading: rolesLoading } = useMyRoles();
  const isFounder = has("admin", "founder");
  const isMd = has("admin", "founder", "managing_director");

  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [decided, setDecided] = useState<DecidedItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const out = await loadApprovals({ userId, isFounder, isMd, canApproveStrategy, canSeeFinance, roles });
    setItems(out.items);
    setDecided(out.decided);
    setLoading(false);
  };

  useEffect(() => {
    if (rolesLoading) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolesLoading, userId, isFounder, isMd, canApproveStrategy]);

  const [tab, setTab] = useState<"mine" | "others" | "decided">("mine");
  const [find, setFind] = useState("");
  const [kind, setKind] = useState("");
  const mine = useMemo(() => items.filter((i) => i.mine), [items]);
  const others = useMemo(() => items.filter((i) => !i.mine), [items]);
  const canApproveAnything = isFounder || isMd || canApproveStrategy || mine.length > 0;

  const count = (l: ApprovalItem[], kinds: string[]) => l.filter((i) => kinds.includes(i.kind)).length;
  const mineMoney = mine.reduce((a, i) => a + (i.amount ?? 0), 0);
  const list = tab === "others" ? others : mine;
  const q = find.trim().toLowerCase();
  const seen = list.filter((i) => (!kind || i.kind === kind) && (!q || [i.move, i.title, i.who, i.detail].some((v) => String(v ?? "").toLowerCase().includes(q))));

  return (
    <AppShell eyebrow="Approvals">
      <Seo
        title="Approvals · Site 99"
        description="Everything across the studio waiting for a sign-off, in one place."
        path="/app/approvals"
        noindex
      />
      <PageHeader
        eyebrow="Approvals"
        title="Approvals."
        lede={
          canApproveAnything
            ? "Everything that needs your yes, in one place. Decide right here."
            : "Where every sign-off in the studio currently sits, so you know who is holding a thing up."
        }
        actions={
          <Button variant="outline" size="sm" className="max-md:hidden" onClick={load}>
            Refresh
          </Button>
        }
      />

      {loading ? (
        <p className="text-sm text-ink-soft">Loading…</p>
      ) : (
        <>
          <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto p-0.5" role="tablist" aria-label="Approvals">
            {([["mine", "Waiting for you", mine.length], ["others", "With someone else", others.length], ["decided", "Decided", 0]] as const).map(([k, l, n]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setKind(""); setFind(""); }} className={`tab-btn focus-ring ${tab === k ? "hero-ink" : ""}`}>{l}{n ? <span className="num ml-2">{n}</span> : null}</button>
            ))}
          </div>
          {tab === "mine" && (
            <>
              <div className={`mb-3.5 grid grid-cols-2 gap-3 lg:grid-cols-4 ${mine.length ? "" : "max-md:hidden"}`}>
                <Metric label="Waiting for you" value={mine.length} tone={mine.length ? "signal" : "default"} />
                <Metric label="Money" value={count(mine, ["cash_request", "payment_line", "loan"])} hint={mineMoney ? formatUGX(mineMoney) : undefined} />
                <Metric label="Contracts" value={count(mine, ["contract"])} />
                <Metric label="Everything else" value={count(mine, ["strategy", "content", "workflow"])} />
              </div>
              <OnboardingSignoffs />
            </>
          )}
          {tab !== "decided" ? (
            <section className="surface overflow-hidden !p-0">
              <div className="p-4 md:p-5">
                <h2 className="text-lg font-extrabold tracking-tight">{tab === "mine" ? "Decide now" : "Not yours to decide"}</h2>
                {list.length > 3 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <input type="search" aria-label="Search this list" placeholder="Search this list" value={find} onChange={(e) => setFind(e.target.value)} className="field min-h-11 min-w-0 flex-1 basis-56" />
                    <div className="no-scrollbar flex max-w-full gap-2 overflow-x-auto p-0.5">
                      {["", ...new Set(list.map((i) => i.kind))].map((k) => <button key={k || "all"} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`tab-btn focus-ring ${kind === k ? "!border-signal text-signal" : ""}`}>{k ? KIND_LABEL[k as ApprovalItem["kind"]] : "All"}</button>)}
                    </div>
                  </div>
                )}
              </div>
              {seen.length ? (
                <ul className="divide-y divide-rule border-t border-rule">{seen.map((i) => <Row key={i.id} item={i} onDone={load} />)}</ul>
              ) : (
                <p className="border-t border-rule px-5 py-4 text-sm text-ink-soft">
                  {list.length ? "Nothing matches that search." : tab === "others" ? "Nothing is stuck with anyone else." : canApproveAnything ? "Nothing needs your sign-off. All clear." : "You are not a sign-off point right now."}
                </p>
              )}
            </section>
          ) : (
            <section className="surface overflow-hidden !p-0">
              <h2 className="p-4 text-lg font-extrabold tracking-tight md:p-5">Recently decided</h2>
              {decided.length === 0 ? <p className="border-t border-rule px-5 py-4 text-sm text-ink-soft">Nothing decided yet.</p> : (
                <ul className="divide-y divide-rule border-t border-rule">
                  {decided.map((d) => (
                    <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 md:px-5">
                      <div className="min-w-0 flex-1 basis-full sm:basis-0"><div className="text-[15px] font-bold sm:truncate">{d.title}</div><div className="text-sm text-ink-soft">{KIND_LABEL[d.kind]}{d.when ? `, ${new Date(d.when).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Kampala" })}` : ""}</div></div>
                      <StatusChip value={d.outcome} tone={d.tone} />
                      {d.to && canOpenPage(d.to, departments) ? <Link to={d.to} className="tab-btn focus-ring">Open</Link> : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </AppShell>
  );
}
