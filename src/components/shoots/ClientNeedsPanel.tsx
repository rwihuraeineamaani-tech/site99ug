import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, FileText, Plus } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { Box, Label, red, soft } from "@/components/content/bits";
import { supabase } from "@/integrations/supabase/client";
import { downloadShootBrief, loadShootBrief, NEED_STATUS, ugx, type ShootNeed } from "@/lib/shootBriefPdf";
import { cn } from "@/lib/utils";

const table = () => supabase.from("shoot_day_client_needs" as never);
const f = "field mt-1.5 min-h-12 w-full text-base font-normal text-ink";
const blank = { item: "", qty: "1", price: "", payer: "client" as ShootNeed["payer"], note: "", visible: true, status: "needed" as ShootNeed["status"] };

/** What the client brings to the shoot. They see this list on their own shoot page. */
export default function ClientNeedsPanel({ dayId }: { dayId: string }) {
  const [rows, setRows] = useState<ShootNeed[]>([]), [open, setOpen] = useState<ShootNeed | "new" | null>(null), [v, setV] = useState(blank), [busy, setBusy] = useState(false);
  const load = useCallback(async () => { const { data } = await table().select("*").eq("shoot_day_id", dayId).order("created_at"); setRows((data as unknown as ShootNeed[]) ?? []); }, [dayId]);
  useEffect(() => { void load(); }, [load]);
  const start = (r: ShootNeed | "new") => { setV(r === "new" ? blank : { item: r.item, qty: String(r.qty), price: r.unit_price_ugx ? String(r.unit_price_ugx) : "", payer: r.payer, note: r.note ?? "", visible: r.visible_to_client, status: r.status }); setOpen(r); };
  const done = async (p: PromiseLike<{ error: { message: string } | null }>, ok: string) => { setBusy(true); const { error } = await p; setBusy(false); if (error) return void toast.error(error.message); toast.success(ok); setOpen(null); void load(); };
  const save = () => { if (!v.item.trim()) return void toast.error("Say what is needed."); const x = { item: v.item.trim(), qty: Math.max(1, Number(v.qty) || 1), unit_price_ugx: Math.round(Number(v.price) || 0), payer: v.payer, note: v.note.trim() || null, visible_to_client: v.visible, status: v.status }; void done(open === "new" ? table().insert({ ...x, shoot_day_id: dayId } as never) : table().update(x as never).eq("id", (open as ShootNeed).id), "Saved."); };
  const total = rows.filter((r) => r.payer === "client" && r.visible_to_client).reduce((t, r) => t + r.qty * r.unit_price_ugx, 0);
  return (
    <Box title="What the client brings" hint={total ? `They pay ${ugx(total)}` : undefined}>
      <ul className="divide-y divide-rule">{rows.map((r) => (
        <li key={r.id}><button type="button" onClick={() => start(r)} className="focus-ring flex min-h-[60px] w-full items-center gap-3 rounded-md py-2 text-left"><span className="min-w-0 flex-1"><span className="block text-[15px] font-bold">{r.item}{r.qty > 1 && `, ${r.qty}`}</span><span className="block text-sm text-ink-soft">{[NEED_STATUS[r.status], r.payer === "client" ? "client pays" : "Site 99 pays", r.unit_price_ugx ? ugx(r.qty * r.unit_price_ugx) : "", r.note].filter(Boolean).join(", ")}</span></span>{r.visible_to_client ? <Eye className="h-5 w-5 shrink-0 text-ink-soft" aria-label="The client sees this" /> : <EyeOff className="h-5 w-5 shrink-0 text-ink-faint" aria-label="Hidden from the client" />}</button></li>))}</ul>
      {!rows.length && <p className="pb-1 text-[15px] text-ink-soft">Nothing yet. Add products, outfits, people or access they must bring.</p>}
      <div className="mt-3 grid grid-cols-2 gap-2"><button type="button" onClick={() => start("new")} className={soft}><Plus className="h-5 w-5" aria-hidden />Add</button><button type="button" onClick={() => void loadShootBrief(dayId).then((b) => downloadShootBrief(b, "client")).catch((e: Error) => toast.error(e.message))} className={soft}><FileText className="h-4 w-4" aria-hidden />Client PDF</button></div>
      <Panel title={open === "new" ? "What do they bring?" : "Change this item"} open={!!open} onClose={() => setOpen(null)}>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <Label text="Item"><input autoFocus value={v.item} onChange={(e) => setV({ ...v, item: e.target.value })} placeholder="Product samples" className={f} /></Label>
          <div className="grid grid-cols-2 gap-3"><Label text="How many"><input inputMode="numeric" value={v.qty} onChange={(e) => setV({ ...v, qty: e.target.value.replace(/\D/g, "") })} className={f} /></Label><Label text="Price each, UGX"><input inputMode="numeric" value={v.price ? Number(v.price).toLocaleString("en-GB") : ""} onChange={(e) => setV({ ...v, price: e.target.value.replace(/\D/g, "") })} className={f} /></Label></div>
          <div className="grid grid-cols-2 gap-3"><Label text="Who pays?"><select value={v.payer} onChange={(e) => setV({ ...v, payer: e.target.value as ShootNeed["payer"] })} className={f}><option value="client">The client</option><option value="site99">Site 99</option></select></Label><Label text="Where is it?"><select value={v.status} onChange={(e) => setV({ ...v, status: e.target.value as ShootNeed["status"] })} className={f}>{Object.entries(NEED_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Label></div>
          <Label text="Note"><input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} className={f} /></Label>
          <label className="flex min-h-11 items-center gap-3 text-base font-semibold"><input type="checkbox" checked={v.visible} onChange={(e) => setV({ ...v, visible: e.target.checked })} className="h-5 w-5 accent-[hsl(var(--signal))]" />The client sees this</label>
          <button type="submit" disabled={busy} className={red}>Save</button>
          {open !== "new" && open && <button type="button" disabled={busy} onClick={() => void done(table().delete().eq("id", open.id), "Removed.")} className={cn(soft, "text-signal")}>Remove it</button>}
        </form>
      </Panel>
    </Box>
  );
}
