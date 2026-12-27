import { useNavigate, useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, FileUser, Mail, MessageCircle, Pencil, Phone } from "lucide-react";
import { toast } from "sonner";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { StatusChip } from "@/components/system/StatusChip";
import { Box, Cover } from "@/components/content/bits";
import { DateTile, ShellName } from "@/components/phone/PhonePages";
import { useMyRoles } from "@/hooks/useMyRoles";
import { usePeople } from "@/hooks/usePeople";
import { useStudio } from "@/hooks/useStudio";
import { supabase } from "@/integrations/supabase/client";
import { openDirectChat } from "@/lib/chat";
import { niceDay, statusOf } from "@/lib/studio";
import { waNumber } from "@/lib/talent";
import { cn } from "@/lib/utils";

const act = "focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-white/15 px-4 text-base font-bold";
type Card = { email: string; bio: string | null; created_at: string; phone?: string | null };

/** One teammate, for everyone on the team: who they are, how to reach them and what they are on. */
export default function Person() {
  const { id = "" } = useParams(), go = useNavigate(), { userId } = useMyRoles(), s = useStudio(), dir = usePeople(), me = userId === id;
  const { data, isLoading, error } = useQuery({ queryKey: ["person", id, userId], enabled: !!userId && !!id, queryFn: async () => {
    /* A phone number is personal, so only the person and those who run the People page get it. */
    const runs = !!(await supabase.rpc("can_view_people" as never, { _u: userId } as never)).data;
    const { data, error } = await supabase.from("team_members").select(`email, bio, created_at${runs || userId === id ? ", phone" : ""}` as "*").eq("user_id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return { card: data as unknown as Card | null, runs };
  } });
  const p = dir.team.get(id), card = data?.card, name = p?.name ?? "";
  const jobs = s.items.filter((i) => !i.cancelled_at && !["Idea", "Posted", "Archived", "Rejected"].includes(i.stage)).map((i) => ({ i, roles: (s.crew[i.id] ?? []).filter((c) => c.user_id === id).map((c) => c.role.replace(/^Other: ?/, "")) })).filter((x) => x.roles.length)
    .sort((a, b) => (a.i.planned_at ?? "9").localeCompare(b.i.planned_at ?? "9"));
  const shoots = [...new Map(jobs.flatMap(({ i }) => { const d = s.shoot[i.id]; return d?.date && d.date >= s.today && !["cancelled", "done"].includes(d.status) ? [[d.day_id, { d, owner: s.ownerName(i) }] as const] : []; })).values()].sort((a, b) => (a.d.date as string).localeCompare(b.d.date as string));
  const clients = s.clients.filter((c) => c.handler_user_id === id), wa = waNumber(card?.phone ?? null);
  const chat = () => openDirectChat(id).then((t) => go(`/app/chat/${t}`), (e: Error) => toast.error(e.message));
  const row = "focus-ring flex min-h-[64px] items-center gap-3 rounded-md py-2.5";
  return (
    <AppShell eyebrow="Team">
      <Seo title={`${name || "Profile"} · Site 99`} description="A teammate's profile." path={`/app/people/${id}`} noindex />
      <ShellName name="Profile" />
      <button type="button" onClick={() => (window.history.state?.idx ? go(-1) : go("/app"))} className="focus-ring mb-2 inline-flex min-h-11 items-center gap-2 rounded-md text-[15px] font-semibold text-ink-soft"><ArrowLeft className="h-4 w-4" aria-hidden />Back</button>
      {error ? <p role="alert" className="surface p-6 text-base font-semibold text-signal">This profile did not load. Check your internet.</p> : isLoading || !data || (card && !p) ? <p className="py-10 text-base text-ink-soft">Loading.</p> : !card || !p ? <p className="surface p-6 text-base text-ink-soft">This person is no longer on the team.</p> : <>
        <section aria-label={name} className="hero-ink overflow-hidden !p-0 md:grid md:grid-cols-[280px_1fr]">
          <span className={cn("relative grid place-items-center overflow-hidden [container-type:inline-size] md:h-full md:min-h-[300px] md:!aspect-auto", p.photo ? "aspect-[5/4]" : "aspect-[5/2]")}>{p.photo ? <img src={p.photo} alt={name} className="absolute inset-0 h-full w-full object-cover" /> : <span aria-hidden className="text-[clamp(3rem,30cqw,6rem)] font-black tracking-[-0.06em] text-white/90">{name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("")}</span>}</span>
          <div className="p-5 md:p-7">
            <h1 className="break-words text-[34px] font-extrabold leading-[1.05] tracking-tight md:text-[44px]">{name}</h1>
            <p className="mt-1 text-lg">{p.title ?? "Site 99 team"}</p>
            {card.bio && <p className="mt-3 max-w-prose whitespace-pre-line text-base opacity-90">{card.bio}</p>}
            <p className="mt-3 text-sm opacity-80">On the system since {new Date(card.created_at).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "Africa/Kampala" })}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {me ? <Link to="/app/settings" className="hero-btn focus-ring inline-flex min-h-12 items-center justify-center gap-2 px-6 text-base font-bold max-md:w-full"><Pencil className="h-4 w-4" aria-hidden />Change my profile</Link>
                : <button type="button" onClick={() => void chat()} className="hero-btn focus-ring inline-flex min-h-12 items-center justify-center gap-2 px-6 text-base font-bold max-md:w-full"><MessageCircle className="h-5 w-5" aria-hidden />Message {name.split(" ")[0]}</button>}
              {!me && card.phone && <a href={`tel:${card.phone.replace(/[^\d+]/g, "")}`} className={act}><Phone className="h-5 w-5" aria-hidden />Call</a>}
              {!me && wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className={act}><MessageCircle className="h-5 w-5" aria-hidden />WhatsApp</a>}
              {!me && <a href={`mailto:${card.email}`} className={act}><Mail className="h-5 w-5" aria-hidden />Email</a>}
              {data.runs && <Link to={`/app/ops/people?person=${id}`} className={act}><FileUser className="h-5 w-5" aria-hidden />Staff file</Link>}
            </div>
          </div>
        </section>
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
          <Box title="Working on" hint={jobs.length ? `${jobs.length} open` : undefined}>{jobs.length ? <ul className="divide-y divide-rule">{jobs.slice(0, 12).map(({ i, roles }) => { const t = statusOf(i, s.around(i)); return <li key={i.id}><Link to={`/app/content/${i.ref_no}`} className={row}><Cover id={i.id} className="!h-12 !w-10" /><span className="min-w-0 flex-1"><span className="line-clamp-2 break-words text-base font-bold leading-snug">{i.title}</span><span className="block truncate text-sm text-ink-soft">{[s.ownerName(i), ...roles].join(", ")}</span></span><StatusChip value={t.text} tone={t.tone} /></Link></li>; })}</ul> : <p className="text-[15px] text-ink-soft">{s.loading ? "Loading." : "No open posts you can see."}</p>}{jobs.length > 12 && <p className="mt-2 text-sm text-ink-soft">And {jobs.length - 12} more.</p>}</Box>
          <div className="grid gap-4">
            {shoots.length > 0 && <Box title="Coming shoots"><ul className="divide-y divide-rule">{shoots.slice(0, 5).map(({ d, owner }) => <li key={d.day_id}><Link to={`/app/shoots/${d.day_id}`} className={row}><DateTile date={d.date} /><span className="min-w-0 flex-1"><span className="block truncate text-base font-bold">{owner}</span><span className="block truncate text-sm text-ink-soft">{[niceDay(d.date as string, s.today).replace(/^./, (c) => c.toUpperCase()), d.call && `call at ${d.call}`].filter(Boolean).join(", ")}</span></span><ChevronRight className="h-5 w-5 text-ink-faint" aria-hidden /></Link></li>)}</ul></Box>}
            {clients.length > 0 && <Box title="Clients they handle"><ul className="divide-y divide-rule">{clients.map((c) => { const logo = dir.clients.get(c.name)?.photo; return <li key={c.id}><Link to={`/app/residents/${c.id}`} className={row}><span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-paper-sunken text-sm font-extrabold text-ink-soft">{logo ? <img src={logo} alt="" className="h-full w-full object-contain" /> : c.name.slice(0, 1)}</span><span className="min-w-0 flex-1 truncate text-base font-bold">{c.name}</span><ChevronRight className="h-5 w-5 text-ink-faint" aria-hidden /></Link></li>; })}</ul></Box>}
          </div>
        </div>
      </>}
    </AppShell>
  );
}
