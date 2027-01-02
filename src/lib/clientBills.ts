export type Bill = { status: string; total_ugx: number | null; amount_paid_ugx: number | null };

/** Invoices a client should see. Cancelled ones and drafts are not theirs to pay. */
export const realBills = <T extends { status: string }>(list: T[]) => list.filter((i) => i.status !== "void" && i.status !== "draft");

export function billTotals(list: Bill[]) {
  const real = realBills(list);
  const billed = real.reduce((t, i) => t + Number(i.total_ugx ?? 0), 0);
  const paid = real.reduce((t, i) => t + Number(i.amount_paid_ugx ?? 0), 0);
  const owed = real.reduce((t, i) => t + Math.max(0, Number(i.total_ugx ?? 0) - Number(i.amount_paid_ugx ?? 0)), 0);
  return { billed, paid, owed };
}
