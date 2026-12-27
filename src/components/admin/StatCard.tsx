export function StatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="surface stat min-w-0 p-4 md:p-5">
      <div className="text-sm font-semibold text-ink-soft">{label}</div>
      <div className={`display num mt-1.5 text-xl md:text-[30px] ${String(value).length > 9 ? "stat-long" : ""}`}>{value}</div>
      {hint && <div className="mt-1 text-[13px] text-ink-soft">{hint}</div>}
    </div>
  );
}

export function StatusPill({ status }: { status?: string }) {
  const s = (status || "").toLowerCase();
  const tone =
    s === "paid"
      ? "border-site-red text-site-red"
      : s === "pending"
      ? "border-foreground/30 text-foreground"
      : "border-muted-foreground/40 text-muted-foreground";
  return (
    <span className={`inline-block rounded-full border px-2 py-0.5 mono text-[9px] uppercase tracking-[0.2em] ${tone}`}>
      {status || "—"}
    </span>
  );
}

export default StatCard;
