import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import ClientFiles from "@/components/clientspace/ClientFiles";
import { useClient } from "@/components/client/ctx";
import { Art, Card, Page, Soft, btn } from "@/components/client/kit";
import type { Post } from "@/lib/clientApp";
import { contractPdfBlob, type ContractForPdf } from "@/lib/contractPdf";
import { noteUse } from "@/lib/contentHistory";
import { deleteDay, saveFiles } from "@/lib/contentVideos";
import { showFile, showStored } from "@/lib/files";

type Deal = ContractForPdf & { id: string; file_path: string | null; status: string };
export default function ClientFilesPage() {
  const { c, posts, base, can } = useClient(), [saved, setSaved] = useState<string[]>([]), [deals, setDeals] = useState<Deal[]>([]), [briefs, setBriefs] = useState<{ id: string; title: string; file_url: string | null }[]>([]), money = can("money");
  useEffect(() => {
    if (money) void supabase.from("resident_contracts").select("*").eq("resident_id", c.id).neq("status", "draft").order("starts_on", { ascending: false }).then(({ data }) => setDeals((data as unknown as Deal[]) ?? []));
    void supabase.from("briefs").select("id, title, file_url").eq("resident_id", c.id).order("created_at", { ascending: false }).limit(20).then(({ data }) => setBriefs(((data as unknown as typeof briefs) ?? []).filter((b) => b.file_url)));
  }, [c.id, money]);
  const left = (p: Post) => { const d = deleteDay(p.posted_at); return d ? Math.max(0, Math.ceil((d.getTime() - Date.now()) / 864e5)) : null; };
  const done = (posts ?? []).filter((p) => p.file && ["Handover", "Posted", "Archived"].includes(p.stage)).sort((a, b) => (left(a) ?? 999) - (left(b) ?? 999));
  const save = async (p: Post) => { if (!p.file) return; try { await saveFiles(p.file, p.title); noteUse(p.id, "file_saved"); setSaved((s) => [...s, p.id]); } catch (e) { toast.error((e as Error).message); } };
  return (
    <Page title="Files" sub="Yours to keep" back={`${base}/more`}>
      <div className="flex flex-col gap-[14px] md:grid md:grid-cols-2 md:items-start md:gap-[18px]">
        <Card title="Finished videos and designs"><Soft className="mb-1.5 mt-1">Save them before they are cleared, 30 days after posting.</Soft>
          {!done.length ? <p className="border-t border-[#ececf0] pt-3">Nothing here right now.</p> : done.map((p) => { const n = left(p); return <div key={p.id} className="flex items-center gap-3 border-t border-[#ececf0] py-2.5"><Art p={p} className="h-[52px] w-10 rounded-[7px]" /><span className="min-w-0 flex-1"><b className="line-clamp-2 leading-[1.25]">{p.title}</b><span className="text-[13px]" style={{ color: n != null && n <= 5 ? "#a32019" : "#5d6070", fontWeight: n != null && n <= 5 ? 700 : 500 }}>{n == null ? "Not posted yet" : n ? `${n} ${n === 1 ? "day" : "days"} left` : "Last day"}</span></span><button type="button" onClick={() => void save(p)} className={btn.grey}>{saved.includes(p.id) ? "Saved" : "Save"}</button></div>; })}</Card>
        <div className="flex min-w-0 flex-col gap-[14px] md:gap-[18px]">
          {(!!deals.length || !!briefs.length) && <Card title="Kept for good"><ul className="mt-1">{deals.map((d) => <li key={d.id} className="flex min-h-[56px] items-center justify-between gap-3 border-b border-[#ececf0] last:border-0"><span className="min-w-0"><b className="line-clamp-2 leading-tight">{d.title || "Your contract"}</b><span className="text-[13px] text-[#5d6070]">{d.file_path ? "Signed copy" : "Contract terms"}</span></span><button type="button" className={btn.grey} onClick={() => (d.file_path ? showStored("resident-contracts", d.file_path, d.title) : showFile({ title: d.title, filename: "Contract.pdf", load: () => contractPdfBlob(d, c.name) as Promise<Blob> }))}>Open</button></li>)}{briefs.map((b) => <li key={b.id} className="flex min-h-[56px] items-center justify-between gap-3 border-b border-[#ececf0] last:border-0"><b className="min-w-0 truncate">{b.title}</b><a className={btn.grey} href={b.file_url as string} target="_blank" rel="noreferrer">Open</a></li>)}</ul></Card>}
          <Card title="Your brand files"><Soft className="mb-3 mt-1">Logos, product photos, price lists. Your team gets them straight away.</Soft><ClientFiles residentId={c.id} /></Card>
        </div>
      </div>
    </Page>
  );
}
