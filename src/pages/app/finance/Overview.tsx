import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PhoneHeading, PhoneHero } from "@/components/phone/kit";
import FinancePage from "@/components/finance/FinancePage";
import { SectionHeading, Metric, Money } from "@/components/system";
import { catLabel, monthLabel, todayISO } from "@/lib/finance";
import { balanceBefore, loadAccounts, loadMoves } from "@/lib/accounts";
import { loadContractMoney, type ContractMoney } from "@/lib/contractLifecycle";

type Balance = { wallet_id: string; wallet_name: string; balance: number };
type Row = { category: string; money_in: number; money_out: number };

const money = (v: number) => Math.round(v).toLocaleString("en-GB");
const SHADES = ["#d6342a", "#3d424f", "#ef7a70", "#7b8090", "#8f1d15", "#b9bdc8"];

export default function FinanceOverview() {
  const month = todayISO().slice(0, 7);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [pending, setPending] = useState(0);
  const [pendingAmount, setPendingAmount] = useState(0);
  const [recurring, setRecurring] = useState(0);
  const [contractMoney, setContractMoney] = useState<ContractMoney[]>([]);
  const [bills, setBills] = useState({ owed: 0, count: 0 });
  const [toPay, setToPay] = useState<{ id: string; party_name: string; category: string; left: number }[]>([]);
  const [owed, setOwed] = useState(0);
  const [find, setFind] = useState("");
  const [names, setNames] = useState<Record<string, string>>({});

  useEffect(() => {
    (async () => {
      const [b, s, r, rec, inv] = await Promise.all([
        Promise.all([loadAccounts(), loadMoves()]),
        supabase.rpc("finance_month_summary", { _month: `${month}-01` }),
        supabase.from("cash_requests").select("amount_ugx, status").in("status", ["submitted", "md_approved"]),
        supabase.from("recurring_payments").select("amount_ugx").eq("active", true),
        supabase.from("invoices").select("id, party_name, category, direction, total_ugx, amount_paid_ugx, status").not("status", "in", "(paid,void)"),
      ]);
      const open = (inv.data as { id: string; party_name: string; category: string; direction: string; status: string; total_ugx: number | null; amount_paid_ugx: number | null }[]) ?? [];
      setOwed(open.filter((x) => x.direction === "out" && x.status !== "draft").reduce((t, x) => t + Math.max(0, (x.total_ugx ?? 0) - (x.amount_paid_ugx ?? 0)), 0));
      setToPay(open.filter((x) => x.direction === "in" && ["approved", "part_paid"].includes(x.status)).map((x) => ({ id: x.id, party_name: x.party_name, category: x.category, left: Math.max(0, (x.total_ugx ?? 0) - (x.amount_paid_ugx ?? 0)) })));
      const due = open.filter((x) => x.direction === "in" && ["approved", "part_paid"].includes(x.status)).map((x) => Math.max(0, (x.total_ugx ?? 0) - (x.amount_paid_ugx ?? 0))).filter(Boolean);
      setBills({ owed: due.reduce((a, x) => a + x, 0), count: due.length });
      setBalances(b[0].filter((a) => a.active).map((a) => ({ wallet_id: a.id, wallet_name: a.name, balance: balanceBefore(a, b[1]) })));
      setRows((s.data as Row[]) ?? []);
      const reqs = (r.data as { amount_ugx: number }[]) ?? [];
      setPending(reqs.length);
      setPendingAmount(reqs.reduce((t, x) => t + x.amount_ugx, 0));
      setRecurring(((rec.data as { amount_ugx: number }[]) ?? []).reduce((t, x) => t + x.amount_ugx, 0));
      const [cm, rs] = await Promise.all([loadContractMoney(), supabase.from("residents").select("id, name")]);
      setContractMoney(cm);
      setNames(Object.fromEntries(((rs.data as { id: string; name: string }[]) ?? []).map((x) => [x.id, x.name])));
    })();
  }, [month]);

  const ending = contractMoney.filter((c) => c.status === "renewal_due");
  const owedList = contractMoney.filter((c) => c.status === "ended_unpaid");

  const total = balances.reduce((t, b) => t + Number(b.balance ?? 0), 0);
  const inn = rows.reduce((t, r) => t + Number(r.money_in ?? 0), 0);
  const out = rows.reduce((t, r) => t + Number(r.money_out ?? 0), 0);
  const spend = [...rows].filter((r) => r.money_out > 0).sort((a, b) => b.money_out - a.money_out);
  const name = new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });

  return (
    <FinancePage
      title="Where the money stands."
      lede={`Balances, this month and what is waiting, ${monthLabel(`${month}-01`)}.`}
      path="/app/finance"
      phoneBare
      actions={
        <Link
          to="/app/finance/cashbook"
          className="ctl ctl-solid focus-ring px-5 py-2.5 text-sm font-bold"
        >
          Open the cashbook
        </Link>
      }
    >
      <div className="md:hidden">
        <PhoneHero label="Cash today" value={`UGX ${money(total)}`} facts={[{ label: "Clients owe", value: money(owed) }, { label: "Bills to pay", value: money(bills.owed) }]} />
        <PhoneHeading>To approve</PhoneHeading>
        {pending ? <Link to="/app/approvals" className="pane focus-ring flex min-h-16 items-center gap-3 rounded-xl px-3.5"><span className="min-w-0 flex-1"><strong className="block text-base font-bold">{pending} {pending === 1 ? "request" : "requests"}</strong><span className="text-sm text-ink-soft">UGX {money(pendingAmount)}</span></span><span className="hero-ink px-4 py-2.5 text-[15px] font-bold">Decide</span></Link> : <p className="text-[15px] text-ink-soft">Nothing waiting.</p>}
        <PhoneHeading>To pay</PhoneHeading>
        {toPay.length ? <ul className="pane mb-6 divide-y divide-rule rounded-xl px-3.5">{toPay.slice(0, 6).map((b) => <li key={b.id} className="flex min-h-[68px] items-center gap-3 py-2"><span className="min-w-0 flex-1"><strong className="block truncate text-base font-bold">{b.party_name}</strong><span className="block text-sm text-ink-soft">{catLabel(b.category)}, UGX {money(b.left)}</span></span><Link to="/app/finance/payments" aria-label={`Pay ${b.party_name}`} className="hero-ink focus-ring px-4 py-2.5 text-[15px] font-bold">Pay</Link></li>)}</ul> : <p className="mb-6 text-[15px] text-ink-soft">No approved bills are waiting.</p>}
      </div>
      <div className="mb-3.5 grid gap-3 max-md:hidden sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Money we have today" value={money(total)} hint="UGX, all accounts" />
        <Metric label={`Money in, ${name}`} value={money(inn)} />
        <Metric label={`Money out, ${name}`} value={money(out)} hint={`${inn - out < 0 ? "Down" : "Up"} ${money(Math.abs(inn - out))} so far`} />
        <Link to="/app/finance/payments" className="focus-ring block rounded-xl"><Metric label="Bills to pay" value={money(bills.owed)} hint={bills.count ? `${bills.count} not paid yet` : "Every bill is paid"} tone={bills.owed ? "signal" : "default"} /></Link>
      </div>

      <section className="surface mb-3.5 overflow-hidden !p-0">
        <div className="p-4 md:p-5">
          <h2 className="text-lg font-extrabold tracking-tight">Balances</h2>
          {balances.length > 5 && <input type="search" aria-label="Search the accounts" placeholder="Search the accounts" value={find} onChange={(e) => setFind(e.target.value)} className="field mt-3 min-h-11 w-full" />}
        </div>
        <ul className="divide-y divide-rule border-t border-rule">
          {balances.filter((b) => b.wallet_name.toLowerCase().includes(find.trim().toLowerCase())).map((b) => (
            <li key={b.wallet_id}><Link to={`/app/finance/cashbook?account=${b.wallet_id}`} className="focus-ring flex min-h-14 items-center gap-4 px-4 py-3 hover:bg-paper-sunken md:px-5"><span className="min-w-0 flex-1 truncate text-[15px] font-bold">{b.wallet_name}</span><span className={`num font-bold ${Number(b.balance) < 0 ? "text-signal" : ""}`}>{money(Number(b.balance ?? 0))}</span></Link></li>
          ))}
          {!balances.length && <li className="px-5 py-4 text-sm text-ink-soft">No accounts to show.</li>}
        </ul>
      </section>

      <section className="surface mb-10 p-4 md:p-5">
        <h2 className="text-lg font-extrabold tracking-tight">Where {name} money went</h2>
        {spend.length ? (
          <>
            <div className="mt-4 flex h-14 gap-0.5 overflow-hidden rounded-md" role="img" aria-label={spend.map((r) => `${catLabel(r.category)} ${money(r.money_out)}`).join(", ")}>
              {spend.map((r, i) => <div key={r.category} style={{ flexGrow: r.money_out, background: SHADES[i % SHADES.length] }} />)}
            </div>
            <ul className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2">
              {spend.map((r, i) => <li key={r.category} className="flex items-center gap-3 text-[15px]"><span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: SHADES[i % SHADES.length] }} aria-hidden /><span className="min-w-0 flex-1 truncate">{catLabel(r.category)}</span><span className="num font-bold">{money(r.money_out)}</span></li>)}
            </ul>
          </>
        ) : <p className="mt-2 text-sm text-ink-soft">Nothing spent yet this month.</p>}
      </section>

      <section className="mb-10">
        <SectionHeading index="03" title="Waiting on someone" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Link to="/app/finance/requests" className="surface card-lift rounded-sm p-5 block">
            <div className="eyebrow text-ink-faint">Requests waiting for approval</div>
            <div className="display text-2xl mt-2">{pending}</div>
            <div className="mt-1 text-[11px] text-ink-soft">
              <Money amount={pendingAmount} /> in total
            </div>
          </Link>
          <Link to="/app/finance/monthly" className="surface card-lift rounded-sm p-5 block">
            <div className="eyebrow text-ink-faint">Monthly bills</div>
            <div className="display text-2xl mt-2">Build and approve</div>
            <div className="mt-1 text-[11px] text-ink-soft"><Money amount={recurring} /> repeats each month</div>
          </Link>
        </div>
      </section>

      <section className="mb-10">
        <SectionHeading index="04" title="Client contracts" hint="renewals and money still owed" />
        <div className="grid gap-3 md:grid-cols-2">
          {[
            { title: "Ending soon, renew within 14 days", list: ending, empty: "No contracts ending in the next 14 days." },
            { title: "Ended with a balance owed", list: owedList, empty: "Every ended contract is fully paid." },
          ].map((box) => (
            <div key={box.title} className="surface rounded-sm p-5">
              <div className="eyebrow text-ink-faint mb-3">{box.title}</div>
              {box.list.length ? (
                <ul className="divide-y divide-rule">
                  {box.list.map((c) => (
                    <li key={c.contract_id} className="py-2 flex items-center gap-3 text-sm">
                      <Link to={`/app/residents/${c.resident_id}`} className="flex-1 min-w-0 truncate underline-offset-2 hover:underline">
                        {names[c.resident_id] ?? "Client"} · {c.title}
                      </Link>
                      <span className="text-[11px] text-ink-soft">{c.ends_on ?? ""}</span>
                      <Link to={`/app/finance/invoices?resident=${c.resident_id}&contract=${c.contract_id}`} className="text-xs num">
                        Owed <Money amount={c.outstanding_ugx} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-soft">{box.empty}</p>
              )}
            </div>
          ))}
        </div>
      </section>
    </FinancePage>
  );
}
