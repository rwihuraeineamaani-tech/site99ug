import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Plus } from "lucide-react";
import { PhoneChips, PhoneEmpty, PhoneHeading } from "@/components/phone/kit";
import { StatusChip, type StateTone } from "@/components/system/StatusChip";
import { useShellTitle } from "@/components/system/shellTitle";
import type { PersonKpi } from "@/lib/kpiPay";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

/** Phone layouts of the pages the team opens most. They show what the page already loaded and send taps back to it. */

/** Puts a name in the phone header from inside a page. */
export function ShellName({ name }: { name: string }) { useShellTitle(name); return null; }

const day = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...o });
export const shortDay = (iso?: string | null) => (iso ? day(iso, { day: "numeric", month: "short" }) : "No date yet");

export function DateTile({ date }: { date?: string | null }) {
  return (
    <span className="hero-ink grid h-[52px] w-[52px] shrink-0 place-items-center content-center !rounded-lg text-center !shadow-none">
      {date ? <><span className="tiny block text-xs font-semibold leading-none">{day(date, { month: "short" })}</span><span className="num mt-1 block text-lg font-extrabold leading-none">{Number(date.slice(8, 10))}</span></> : <span className="tiny text-xs font-semibold leading-tight">No<br />date</span>}
    </span>
  );
}

export const Pane = ({ children, className }: { children: ReactNode; className?: string }) => <ul className={cn("pane divide-y divide-rule overflow-hidden rounded-xl px-3.5", className)}>{children}</ul>;

/** One row: a picture or date, a name, a line under it, a tag, and where it goes. */
export function ItemRow({ lead, title, sub, late, tags, value, to, onClick }: { lead?: ReactNode; title: ReactNode; sub?: ReactNode; late?: boolean; tags?: { value: string; tone?: StateTone }[]; value?: ReactNode; to?: string; onClick?: () => void }) {
  const inner = (
    <>
      {lead}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 break-words text-base font-bold leading-snug text-ink">{title}</span>
        {sub && <span className={cn("mt-0.5 line-clamp-2 break-words text-sm leading-snug", late ? "font-semibold text-signal" : "text-ink-soft")}>{sub}</span>}
        {!!tags?.length && <span className="mt-1.5 flex flex-wrap gap-1.5">{tags.map((t) => <StatusChip key={t.value} value={t.value} tone={t.tone ?? "neutral"} />)}</span>}
      </span>
      {value != null && value !== "" && <span className="num shrink-0 text-right text-base font-bold text-ink">{value}</span>}
      {(to || onClick) && <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden />}
    </>
  );
  const look = "focus-ring flex min-h-[68px] w-full items-center gap-3 rounded-md py-3 text-left";
  return <li>{to ? <Link to={to} className={look}>{inner}</Link> : onClick ? <button type="button" onClick={onClick} className={look}>{inner}</button> : <div className={look}>{inner}</div>}</li>;
}

const Bar = ({ pct, done }: { pct: number; done?: boolean }) => <span className="mt-2 block h-2 overflow-hidden rounded-full bg-paper-sunken"><span className={cn("block h-full rounded-full", done ? "bg-acc-teal" : "bg-signal")} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></span>;

/** Fields that matter now and then: open on a computer, one tap away on a phone. */
export function FoldOnPhone({ label, open, children }: { label: string; open?: boolean; children: ReactNode }) {
  const phone = useIsMobile();
  if (!phone) return <>{children}</>;
  return <details open={open || undefined} className="group mt-1"><summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center justify-between rounded-md text-[15px] font-bold text-signal [&::-webkit-details-marker]:hidden">{label}<ChevronRight className="h-5 w-5 transition-transform group-open:rotate-90" aria-hidden /></summary>{children}</details>;
}

/** A form that adds something. Computers show it. Phones show one button, so the list comes first. */
export function AddFold({ label, children }: { label: string; children: ReactNode }) {
  const phone = useIsMobile();
  const [open, setOpen] = useState(false);
  if (!phone) return <>{children}</>;
  return (
    <div className="mb-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="pane focus-ring flex min-h-[54px] w-full items-center gap-3 rounded-xl px-4 text-left text-base font-bold text-signal"><Plus className={cn("h-[22px] w-[22px] shrink-0 transition-transform", open && "rotate-45")} strokeWidth={2.4} aria-hidden />{open ? "Close" : label}</button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}

/* ---------- KPI ---------- */
export function PhoneKpi({ p, month, money, targetName }: { p: PersonKpi; month: string; money: (n: number) => string; targetName: (metric: string) => string }) {
  return (
    <div>
      <section className="hero-ink p-5">
        <p className="text-sm">Your score, {month}</p>
        <p className="num mt-1 text-[44px] font-extrabold leading-none tracking-tight">{p.score}%</p>
        <span className="mt-3.5 block h-2 overflow-hidden rounded-full bg-white/20"><span className="block h-full rounded-full bg-white" style={{ width: `${p.score}%` }} /></span>
        <dl className="mt-4 grid grid-cols-2 gap-3">
          <div><dt className="text-sm opacity-80">Expected pay</dt><dd className="num text-base font-bold">{p.pay ? money(p.expected) : "No salary entered"}</dd></div>
          <div><dt className="text-sm opacity-80">If you hit every target</dt><dd className="num text-base font-bold">{p.pay ? money(p.possible) : "No salary entered"}</dd></div>
        </dl>
      </section>
      <PhoneHeading hint={p.hasTargets ? `${p.targets.filter((t) => t.counts && t.met).length} of ${p.targets.filter((t) => t.counts).length} hit` : undefined}>Your targets</PhoneHeading>
      {p.targets.length ? (
        <Pane>{p.targets.map((t) => (
          <li key={t.id} className="py-3.5">
            <div className="flex items-start justify-between gap-3"><span className="min-w-0 text-base font-bold leading-snug">{t.label || targetName(t.metric)}</span><span className="num shrink-0 text-base font-bold">{t.actual} of {Number(t.target_value)}</span></div>
            <Bar pct={Number(t.target_value) > 0 ? (t.actual / Number(t.target_value)) * 100 : 0} done={t.met} />
            {(!t.counts || t.met) && <span className="mt-2 block"><StatusChip value={!t.counts ? (t.approval_state === "rejected" ? "Not approved" : "Waiting for a founder") : "Hit"} tone={!t.counts ? "neutral" : "teal"} /></span>}
          </li>
        ))}</Pane>
      ) : <PhoneEmpty>No targets are set for this month yet.</PhoneEmpty>}
      <PhoneHeading>What makes up your score</PhoneHeading>
      <Pane>{p.parts.map((x) => (
        <li key={x.key} className="flex min-h-[60px] items-center justify-between gap-3 py-2.5"><span className="min-w-0"><span className="block text-[15px] font-bold leading-snug">{x.label}</span><span className="block text-sm text-ink-soft">{x.weight ? `Counts for ${x.weight}%` : "Not counted for you"}</span></span><span className={cn("num shrink-0 text-base", x.value === null ? "text-ink-soft" : "font-bold", x.negative && !!x.value && "text-signal")}>{x.value === null ? "Nothing yet" : `${Math.round(x.value * 100)}%`}</span></li>
      ))}</Pane>
      <PhoneHeading>Your pay, line by line</PhoneHeading>
      {p.pay ? (
        <Pane>
          {p.lines.map((l, i) => <li key={i} className="flex min-h-12 items-center justify-between gap-3 py-2 text-[15px]"><span>{l.label}</span><span className={cn("num shrink-0 font-semibold", l.amount < 0 && "text-signal")}>{money(l.amount)}</span></li>)}
          <li className="flex min-h-14 items-center justify-between gap-3 text-base font-extrabold"><span>Expected</span><span className="num">{money(p.expected)}</span></li>
        </Pane>
      ) : <PhoneEmpty>Your base salary has not been entered yet.</PhoneEmpty>}
    </div>
  );
}

/* ---------- Work given to others ---------- */
export type WorkRow = { id: string; group: string; title: string; who: string; due: string; late: boolean; urgent: boolean };
export function PhoneWork({ groups, rows }: { groups: { key: string; label: string }[]; rows: WorkRow[] }) {
  const [show, setShow] = useState("all");
  const seen = groups.filter((g) => show === "all" || g.key === show).map((g) => ({ ...g, rows: rows.filter((r) => r.group === g.key) })).filter((g) => g.rows.length);
  return (
    <div>
      <PhoneChips label="Show" value={show} onChange={setShow} options={[{ value: "all", label: `All ${rows.length}` }, ...groups.map((g) => ({ value: g.key, label: `${g.label} ${rows.filter((r) => r.group === g.key).length}` }))]} />
      {seen.length ? seen.map((g) => (
        <section key={g.key}>
          <PhoneHeading hint={String(g.rows.length)}>{g.label}</PhoneHeading>
          <Pane>{g.rows.map((r) => <ItemRow key={r.id} to={`/app/todo/${r.id}`} title={r.title} sub={r.who} tags={[{ value: r.due, tone: r.late ? "stop" : "neutral" }, ...(r.urgent ? [{ value: "Urgent", tone: "amber" as StateTone }] : [])]} />)}</Pane>
        </section>
      )) : <div className="mt-3"><PhoneEmpty>Nothing here. Press Assign work to give someone a job.</PhoneEmpty></div>}
    </div>
  );
}
