import { supabase } from "@/integrations/supabase/client";

/** A place the company keeps money. */
export type Account = { id: string; name: string; kind: string; color: string; active: boolean; opening_balance_ugx: number; opening_date: string; sort: number; account_number?: string | null };
export type Move = { wallet_id: string; direction: string; amount_ugx: number; entry_date: string };

/** Reads every row of a query, a thousand at a time, because the database never sends more in one go. */
export async function everyRow<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let at = 0; ; at += 1000) {
    const { data, error } = await page(at, at + 999);
    if (error) throw new Error(error.message);
    const rows = (data as T[]) ?? [];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

export const loadAccounts = async () => {
  const { data, error } = await supabase.from("wallets").select("*").order("sort");
  if (error) throw new Error(error.message);
  return (data as unknown as Account[]) ?? [];
};
export const loadMoves = () => everyRow<Move>((a, b) => supabase.from("cashbook_entries").select("wallet_id, direction, amount_ugx, entry_date").order("id").range(a, b));

const sign = (m: { direction: string; amount_ugx: number }) => (m.direction === "in" ? 1 : -1) * Number(m.amount_ugx || 0);

/**
 * What an account held just before a day (leave the day out for now). The opening balance already covers
 * everything before its own date, so older lines are never added on top. Every page uses this one rule.
 */
export function balanceBefore(a: Account, moves: Move[], day?: string) {
  const start = Number(a.opening_balance_ugx || 0), between = (from: string, to?: string) => moves.filter((m) => m.wallet_id === a.id && m.entry_date >= from && (!to || m.entry_date < to)).reduce((t, m) => t + sign(m), 0);
  // Before the opening date it is worked backwards, so one month always ends where the next one starts.
  return day && day < a.opening_date ? start - between(day, a.opening_date) : start + between(a.opening_date, day);
}
export const balancesNow = (accounts: Account[], moves: Move[]) => Object.fromEntries(accounts.map((a) => [a.id, balanceBefore(a, moves)])) as Record<string, number>;

/** Notes that say the money was in cash, or name another account, when it was logged somewhere else. */
export function accountHint(note: string | null | undefined, current: Account | undefined, accounts: Account[]): Account | null {
  const t = (note ?? "").toLowerCase();
  if (!t) return null;
  const named = accounts.find((a) => a.active && a.id !== current?.id && t.includes(a.name.toLowerCase()) && a.name.length > 4);
  if (named) return named;
  if (/\b(in|by|was|as)\s+cash\b|\bcash\b.*\b(paid|delivered|given)\b/.test(t) && current?.kind !== "cash") return accounts.find((a) => a.kind === "cash" && a.active) ?? null;
  if (/\bairtel\b/.test(t) && !/airtel/i.test(current?.name ?? "")) return accounts.find((a) => /airtel/i.test(a.name) && a.active) ?? null;
  return null;
}
