import { balanceBefore, type Account, type Move } from "@/lib/accounts";

/** A typed amount, or null when nothing was typed. A minus is kept, for a bank account in overdraft. */
export const typedAmount = (t: string): number | null => { const d = t.replace(/[^\d]/g, ""); return d ? (/^\s*[-−(]/.test(t) ? -1 : 1) * Number(d) : null; };
export const nextMonth = (month: string) => { const [y, m] = month.split("-").map(Number); return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10); };

export type Counted = {
  /** What the book says now, before any change. */
  bookStart: number; moneyIn: number; moneyOut: number;
  /** What it will start with, or null when nothing was typed. */
  start: number | null;
  /** Where the lines take it by the end. */
  end: number;
  /** Counted at the end, less what the lines add up to. Zero means every line is there. Null when there is nothing to compare. */
  gap: number | null;
};
/** Works out one account for one month. Type the start, the end, or both: with only the end, the start is worked back from it. */
export function workOut(a: Account, moves: Move[], month: string, start: number | null, end: number | null): Counted {
  const from = `${month}-01`, to = nextMonth(month), mine = moves.filter((m) => m.wallet_id === a.id && m.entry_date >= from && m.entry_date < to);
  const sum = (d: string) => mine.filter((m) => m.direction === d).reduce((t, m) => t + Number(m.amount_ugx || 0), 0);
  const moneyIn = sum("in"), moneyOut = sum("out"), net = moneyIn - moneyOut, bookStart = balanceBefore(a, moves, from);
  const s = start ?? (end === null ? null : end - net), closes = (s ?? bookStart) + net;
  return { bookStart, moneyIn, moneyOut, start: s, end: closes, gap: start !== null && end !== null ? end - closes : null };
}
/** Signed-off months whose closing figure this change would move. They must be reopened first. */
export const closedMonthsMoved = (before: Account, after: Account, moves: Move[], closed: string[]) => closed.filter((m) => balanceBefore(before, moves, nextMonth(m)) !== balanceBefore(after, moves, nextMonth(m)));
/** A line somebody logged to act as the opening balance. Kept beside a real one, the money counts twice. */
export const openingLines = <T extends Move & { counterparty_name?: string | null; note?: string | null }>(a: Account, moves: T[], from: string) => moves.filter((m) => m.wallet_id === a.id && m.entry_date >= from && /opening balance|balance (b\/?f|brought)/i.test(`${m.counterparty_name ?? ""} ${m.note ?? ""}`));
