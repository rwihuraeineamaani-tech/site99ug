import { Link, useNavigate } from "react-router-dom";
import { Bell, Camera, ChevronRight, FileText, FolderOpen, Lightbulb, LogOut, UserPlus, Wallet, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useClient } from "@/components/client/ctx";
import { useShootsOf } from "@/components/client/useShoots";
import { Page } from "@/components/client/kit";
import { longDay } from "@/lib/clientApp";
import { kampalaDay } from "@/lib/portalSchedule";

export default function ClientMore() {
  const { c, base, can, preview } = useClient(), go = useNavigate(), today = kampalaDay(new Date()), next = useShootsOf(c.id, can("shoots"))?.find((s) => (s.shoot_date ?? "") >= today && s.status !== "cancelled");
  const row = "focus-ring flex min-h-[68px] w-full items-center gap-[14px] rounded-[14px] bg-white px-4 py-[15px] text-left";
  const list: [boolean, string, LucideIcon, string, string][] = [
    [can("money"), "money", Wallet, "Money", "Closed until you open it"],
    [can("shoots"), "shoots", Camera, "Shoot days", next?.shoot_date ? `Next one is ${longDay(next.shoot_date)}` : "None booked yet"],
    [can("ideas"), "ideas", Lightbulb, "Send an idea", "A sentence or a link"],
    [can("plans"), "plan", FileText, "Your plan and vision board", "Where we are going"],
    [can("files"), "files", FolderOpen, "Files", "Finished videos, logo, contract"],
    [c.ready, "people", UserPlus, "People and access", "Who can approve, who sees money"],
    [true, "alerts", Bell, "Alerts", "Only when something needs you"],
  ];
  return (
    <Page title="More" sub={c.name}>
      <div className="grid gap-[14px] md:grid-cols-2">
        {list.filter((x) => x[0]).map(([, to, I, name, note]) => <Link key={to} to={`${base}/${to}`} className={row}><I className="h-6 w-6 shrink-0" aria-hidden /><span className="min-w-0 flex-1"><b className="block text-[16px]">{name}</b><span className="text-[#5d6070]">{note}</span></span><ChevronRight className="h-5 w-5 shrink-0 text-[#8b8d99]" aria-hidden /></Link>)}
        {!preview && <button type="button" onClick={() => void supabase.auth.signOut().then(() => go("/login", { replace: true }))} className={row}><LogOut className="h-6 w-6 shrink-0" aria-hidden /><b className="text-[16px]">Sign out</b></button>}
      </div>
    </Page>
  );
}
