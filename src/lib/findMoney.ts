export type Found = { key: string; kind: "Cashbook" | "Invoice" | "Bill" | "Request" | "Loan"; date: string; number: string; who: string; amount: number; detail: string; status: string; to: string };
type Cash = { id: string; entry_date: string; direction: string; amount_ugx: number; counterparty_name: string; note: string | null; doc_number: string | null; tid: string | null; reference: string | null; wallet_id: string; reverses_id: string | null };
type Inv = { id: string; direction: string; number: string | null; legacy_number: string | null; party_name: string; total_ugx: number; status: string; issue_date: string; note: string | null };
type Req = { id: string; requester: string; amount_ugx: number; purpose: string; status: string; created_at: string };
type Loan = { id: string; direction: string; counterparty_name: string; principal_ugx: number; purpose: string | null; status: string; start_on: string };
export type MoneyBooks = { cash: Cash[]; bills: Inv[]; requests: Req[]; loans: Loan[]; team: { user_id: string; display_name: string | null }[]; wallets: { id: string; name: string }[] };

const plain = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
const word = (t: string) => { const s = t.replace(/_/g, " "); return s.charAt(0).toUpperCase() + s.slice(1); };
/** Every word typed has to be found. A plain number also finds that exact amount, with or without commas. */
export function findMoney(q: string, b: MoneyBooks): Found[] {
  const text = plain(q.trim()), sum = /^[\d,.\s]+$/.test(text) ? Number(text.replace(/[^\d]/g, "")) : 0, words = text.split(/\s+/).filter(Boolean); if (!words.length) return [];
  const who = Object.fromEntries(b.team.map((t) => [t.user_id, t.display_name || "Team member"])), acct = Object.fromEntries(b.wallets.map((w) => [w.id, w.name]));
  const all: Found[] = [
    ...b.cash.map((c): Found => ({ key: `c${c.id}`, kind: "Cashbook", date: c.entry_date, number: c.doc_number ?? "", who: c.counterparty_name || "Not recorded", amount: c.direction === "in" ? c.amount_ugx : -c.amount_ugx, detail: [acct[c.wallet_id], c.tid || c.reference, c.note?.trim()].filter(Boolean).join(", "), status: c.reverses_id ? "Reversal" : c.direction === "in" ? "Money in" : "Money out", to: `/app/finance/cashbook?month=${c.entry_date.slice(0, 7)}&find=${encodeURIComponent(c.doc_number ?? "")}` })),
    ...b.bills.map((i): Found => ({ key: `i${i.id}`, kind: i.direction === "in" ? "Bill" : "Invoice", date: i.issue_date, number: [i.number, i.legacy_number].filter(Boolean).join(" / "), who: i.party_name, amount: i.total_ugx, detail: i.note ?? "", status: `${i.direction === "in" ? "Bill" : "Invoice"}, ${i.status === "void" ? "cancelled" : i.status.replace(/_/g, " ")}`, to: `/app/finance/invoices${i.direction === "in" ? "?tab=in" : ""}` })),
    ...b.requests.map((r): Found => ({ key: `r${r.id}`, kind: "Request", date: r.created_at.slice(0, 10), number: "", who: who[r.requester] ?? "Team member", amount: r.amount_ugx, detail: r.purpose, status: `Request, ${r.status === "submitted" || r.status === "md_approved" ? "waiting" : r.status}`, to: "/app/finance/requests" })),
    ...b.loans.map((l): Found => ({ key: `l${l.id}`, kind: "Loan", date: l.start_on, number: "", who: l.counterparty_name, amount: l.principal_ugx, detail: l.purpose?.trim() ?? "", status: `${l.direction === "out" ? "Lent out" : "Borrowed"}, ${word(l.status).toLowerCase()}`, to: "/app/finance/loans" })),
  ];
  return all.filter((f) => (sum > 0 && Math.abs(f.amount) === sum) || words.every((w) => plain(`${f.who} ${f.number} ${f.detail} ${f.status}`).includes(w))).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 200);
}
