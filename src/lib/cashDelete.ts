/** A line that would leave the cashbook, as the database lists it. `blocked` says why it cannot. */
export type Going = { id: string; doc_number: string | null; entry_date: string; who: string; direction: string; amount_ugx: number; wallet_id: string; invoice_id: string | null; asked: boolean; blocked: string | null };
/** How much each account changes once these lines are gone. Money out coming off adds back. Accounts that end up the same are left out. */
export function effectOf(list: Pick<Going, "wallet_id" | "direction" | "amount_ugx">[]): [string, number][] {
  const by: Record<string, number> = {};
  list.forEach((l) => { by[l.wallet_id] = (by[l.wallet_id] ?? 0) + (l.direction === "in" ? -l.amount_ugx : l.amount_ugx); });
  return Object.entries(by).filter(([, v]) => v !== 0);
}
