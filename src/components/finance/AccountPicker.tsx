import type { Account } from "@/lib/accounts";
import { cn } from "@/lib/utils";

const KIND: Record<string, string> = { mobile_money: "Mobile money", bank: "Bank", cash: "Cash", payroll: "Payroll", production_fund: "Production fund", other: "Other" };

/** Tap the account the money touched. Nothing is chosen to start with, so nobody saves to the wrong one by accident. */
export default function AccountPicker({ label, accounts, balances, value, onChange, not }: { label: string; accounts: Account[]; balances?: Record<string, number>; value: string; onChange: (id: string) => void; not?: string }) {
  const list = accounts.filter((a) => (a.active || a.id === value) && a.id !== not);
  return (
    <fieldset>
      <legend className="text-[15px] font-bold text-ink">{label}{!value && <span className="ml-2 text-sm font-semibold text-signal">Choose one</span>}</legend>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {list.map((a) => (
          <label key={a.id} className={cn("relative flex min-h-16 cursor-pointer flex-col justify-center rounded-lg border bg-paper-raised py-2 pl-4 pr-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-signal", value === a.id ? "border-signal bg-signal/5 ring-1 ring-signal" : "border-rule hover:border-rule-strong")}>
            <input type="radio" name={label} value={a.id} checked={value === a.id} onChange={() => onChange(a.id)} className="sr-only" />
            <span className="absolute inset-y-2 left-1.5 w-1 rounded" style={{ background: a.color }} aria-hidden />
            <span className="text-sm font-bold leading-tight text-ink">{a.name}</span>
            <span className="num text-xs text-ink-soft">{balances ? (balances[a.id] ?? 0).toLocaleString("en-GB") : KIND[a.kind] ?? a.kind}</span>
          </label>
        ))}
      </div>
      {!list.length && <p className="mt-2 text-sm text-ink-soft">No accounts yet. Add one under Finance, Accounts.</p>}
    </fieldset>
  );
}
