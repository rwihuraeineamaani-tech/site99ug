type Line = {
  id: string;
  direction: string;
  category: string;
  attachment_path: string | null;
  transaction_id: string | null;
  reverses_id: string | null;
  charge_for_id?: string | null;
};

/**
 * Money out with no receipt anywhere, by cashbook line id. A receipt added on the payment board counts.
 * Transfers, bank charges and lines that were reversed never need one.
 */
export function missingReceipts(rows: Line[], txns: Record<string, { invoice_path?: string | null }>): Set<string> {
  const reversed = new Set(rows.map((r) => r.reverses_id).filter(Boolean));
  return new Set(
    rows
      .filter(
        (r) =>
          r.direction === "out" &&
          r.category !== "transfer" &&
          !r.attachment_path &&
          !r.reverses_id &&
          !r.charge_for_id &&
          !reversed.has(r.id) &&
          !(r.transaction_id && txns[r.transaction_id]?.invoice_path),
      )
      .map((r) => r.id),
  );
}
