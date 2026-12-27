import { toast } from "sonner";
import { amountInWords } from "@/lib/amountWords";
import { loadDocProfile } from "@/lib/financeDocs";

export type Voucher = { number: string; date: string; payee: string; amount: number; charge?: number; purpose: string; account: string; proof: string; bill?: string | null; askedBy?: string | null; approvedBy?: string | null; paidBy?: string | null };

/** Prints a payment voucher: who was paid, for what, from where, on whose approval, with room to sign. */
export async function printVoucher(v: Voucher) {
  const w = window.open("", "_blank"); if (!w) return void toast.error("Allow pop-ups to print the voucher.");
  const p = await loadDocProfile(), d = w.document, el = (tag: string, text = "", cls = "") => { const e = d.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
  d.title = `Payment voucher ${v.number}`;
  const css = d.createElement("style");
  css.textContent = "@page{size:A5 landscape;margin:12mm}body{font:12px Montserrat,Arial,sans-serif;color:#17171b;margin:0}header{display:flex;justify-content:space-between;border-bottom:3px solid #c7291f;padding-bottom:8px}h1{font-size:18px;margin:0}h2{font-size:15px;margin:0;text-align:right}small{color:#555}dl{display:grid;grid-template-columns:120px 1fr 120px 1fr;gap:7px 12px;margin:14px 0}dt{color:#555}dd{margin:0;font-weight:700}.sum{background:#f3f3f5;padding:10px 12px;font-size:17px;font-weight:800}.sum small{display:block;font-weight:500;font-size:11px}.sign{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:36px}.sign div{border-top:1px solid #17171b;padding-top:5px;font-size:11px}";
  d.head.append(css);
  const head = el("header"), left = el("div"), right = el("div");
  left.append(el("h1", p.company_name || "Site 99"), el("small", [p.address, p.phone, p.tin && `TIN ${p.tin}`].filter(Boolean).join(", "))); right.append(el("h2", "Payment voucher"), el("small", `${v.number}, ${v.date}`)); head.append(left, right);
  const dl = el("dl"); ([["Paid to", v.payee], ["For", v.purpose], ["From account", v.account], ["Proof", v.proof || "None recorded"], ["Bill number", v.bill || "None"], ["Charge", v.charge ? `UGX ${v.charge.toLocaleString("en-GB")}` : "None"]] as const).forEach(([a, b]) => dl.append(el("dt", a), el("dd", b)));
  const sum = el("div", `UGX ${v.amount.toLocaleString("en-GB")}`, "sum"); sum.append(el("small", amountInWords(v.amount)));
  const sign = el("div", "", "sign"); ([["Asked for by", v.askedBy], ["Approved by", v.approvedBy], ["Paid by", v.paidBy], ["Received by", ""]] as const).forEach(([a, b]) => sign.append(el("div", b ? `${a}: ${b}` : a)));
  d.body.append(head, dl, sum, sign); w.focus(); w.print();
}
