import { useCallback, useEffect, useMemo, useState } from "react";
import { NavLink, Navigate, Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, CalendarDays, Home, LogOut, Menu } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import ChatBanner from "@/components/chat/ChatBanner";
import UploadPill from "@/components/content/UploadPill";
import AccessLoading from "@/components/system/AccessLoading";
import { Ctx, type ClientCtx } from "@/components/client/ctx";
import { Badge } from "@/components/client/kit";
import { useMyRoles } from "@/hooks/useMyRoles";
import useActivityTracker from "@/hooks/useActivityTracker";
import { loadClient, loadPosts, waits, type ClientInfo, type Part } from "@/lib/clientApp";
import { applyThemeClasses } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** What the team is trying out on the control page, before or as it saves. The framed phone listens. */
export const VIEW_CHANNEL = "site99:client-view";
const PART_OF: Record<string, Part> = { calendar: "cal", results: "results", money: "money", shoots: "shoots", ideas: "ideas", plan: "plans", strategy: "plans", files: "files" };

export default function ClientLayout({ preview = false }: { preview?: boolean }) {
  const { clientId, userId, loading } = useMyRoles(), { clientId: asked } = useParams(), qc = useQueryClient(), { pathname } = useLocation(), go = useNavigate();
  const id = (preview ? asked : clientId) ?? null, base = preview ? `/client-view/${id}` : "/portal";
  const [trial, setTrial] = useState<{ hidden: Part[]; approves: boolean } | null>(null);
  useActivityTracker(preview ? "staff" : "client");
  const info = useQuery({ queryKey: ["client-app", id], enabled: !!id, queryFn: () => loadClient(id as string), staleTime: 30_000, refetchOnWindowFocus: true });
  const posts = useQuery({ queryKey: ["client-posts", id], enabled: !!id, queryFn: () => loadPosts(id as string), staleTime: 15_000, refetchOnWindowFocus: true, refetchInterval: 60_000 });
  const refresh = useCallback(() => { void qc.invalidateQueries({ queryKey: ["client-posts", id] }); void qc.invalidateQueries({ queryKey: ["client-app", id] }); }, [qc, id]);

  // The client app is always light, and so are its windows that open on top.
  useEffect(() => { applyThemeClasses(document.body, "light"); document.body.classList.add("capp"); return () => document.body.classList.remove("deck", "deck-light", "capp"); }, []);
  useEffect(() => {
    if (!preview) return;
    const hear = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.type === VIEW_CHANNEL) { setTrial({ hidden: e.data.hidden, approves: e.data.approves }); if (e.data.go) go(`${base}${e.data.go === "/" ? "" : e.data.go}`, { replace: true }); void qc.invalidateQueries({ queryKey: ["client-posts", id] }); } };
    addEventListener("message", hear); window.parent?.postMessage({ type: `${VIEW_CHANNEL}:ready` }, location.origin);
    return () => removeEventListener("message", hear);
  }, [preview, base, go, qc, id]);

  const value = useMemo<ClientCtx | null>(() => {
    if (!info.data || !userId) return null;
    const c: ClientInfo = trial ? { ...info.data, hidden: trial.hidden, approves: trial.approves } : info.data, me = c.me;
    const can: ClientCtx["can"] = (p) => (p === "posts" || !c.hidden.includes(p)) && !(me && ((p === "money" && !me.money) || (!me.posts && ["posts", "cal", "results", "saying", "names", "history"].includes(p))));
    return { c, posts: posts.data ? (me && !me.posts ? [] : posts.data) : null, refresh, base, userId, preview, can };
  }, [info.data, posts.data, trial, userId, base, preview, refresh]);

  if (loading || (id && info.isLoading)) return <AccessLoading />;
  if (!value) return (
    <div className="deck deck-light capp grid min-h-screen place-items-center px-6 text-center"><div className="max-w-sm"><h1 className="text-[22px] font-extrabold">{info.error ? "The app could not open" : "Your account is not ready yet"}</h1><p className="mt-2 text-[#5d6070]">{info.error ? "Check your internet, then try again." : "Ask your Site 99 contact to finish your invite."}</p>
      <button type="button" className="focus-ring mt-5 min-h-11 font-bold text-[#b3241b]" onClick={() => (info.error ? void info.refetch() : void supabase.auth.signOut().then(() => go("/login")))}>{info.error ? "Try again" : "Sign out"}</button></div></div>
  );
  const { can, c } = value, first = pathname.slice(base.length).split("/")[1] ?? "", part = PART_OF[first];
  if (part && !can(part)) return <Navigate to={base} replace />;

  const need = (value.posts ?? []).filter((p) => waits(p, c)).length, tops = ["", "calendar", "results", "more"], top = tops.includes(first) && pathname.slice(base.length).split("/").filter(Boolean).length < 2;
  const TABS = [["", "Home", Home], ["calendar", "Calendar", CalendarDays], ["results", "Results", BarChart3], ["more", "More", Menu]] as const;
  const SIDE: [string, string, boolean][] = [["", "Home", true], ["calendar", "Calendar", can("cal")], ["results", "Results", can("results")], ["plan", "Plan and vision board", can("plans")], ["shoots", "Shoot days", can("shoots")], ["ideas", "Ideas", can("ideas")], ["files", "Files", can("files")], ["money", "Money", can("money")], ["people", "People and access", c.ready], ["alerts", "Alerts", true]];
  const to = (k: string) => (k ? `${base}/${k}` : base);
  return (
    <Ctx.Provider value={value}>
      <div className="deck deck-light capp flex min-h-screen w-full">
        {!preview && <><UploadPill /><ChatBanner userId={value.userId} base={`${base}/chat`} /></>}
        <div className="sticky top-0 hidden h-screen w-[236px] shrink-0 flex-col gap-1 overflow-y-auto bg-[#17171b] px-4 py-6 text-white md:flex">
          <div className="flex items-center gap-3 px-2.5 pb-5"><Badge name={c.name} size={40} /><b className="font-extrabold leading-tight">{c.name}</b></div>
          <nav aria-label="Main" className="flex flex-col gap-0.5">
            {SIDE.filter((s) => s[2]).map(([k, n]) => <NavLink key={k} to={to(k)} end={!k} className={({ isActive }) => cn("focus-ring flex min-h-11 items-center justify-between rounded-[8px] px-3 font-semibold text-white hover:bg-white/5", isActive && "bg-[#34353d] hover:bg-[#34353d]")}><span>{n}</span>{!k && need > 0 && <span className="font-extrabold text-[#ffb9b2]">{need}</span>}</NavLink>)}
          </nav>
          {!preview && <button type="button" onClick={() => void supabase.auth.signOut().then(() => go("/login", { replace: true }))} className="focus-ring mt-auto flex min-h-11 items-center gap-2.5 rounded-[8px] px-3 font-semibold text-[#c9cbd4] hover:text-white"><LogOut className="h-[18px] w-[18px]" aria-hidden /> Sign out</button>}
        </div>
        <div className="min-w-0 flex-1"><Outlet /></div>
        {top && (
          <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-[#e2e2e8] bg-white px-2 pb-[calc(10px+env(safe-area-inset-bottom))] pt-1.5 md:hidden">
            {TABS.filter((t) => (t[0] === "calendar" ? can("cal") : t[0] === "results" ? can("results") : true)).map(([k, n, I]) => (
              <NavLink key={k} to={to(k)} end={!k} className={({ isActive }) => cn("focus-ring relative flex min-h-[54px] flex-1 flex-col items-center justify-center gap-[3px] rounded-lg text-[13px] font-bold", isActive ? "text-[#b3241b]" : "text-[#4b4d5a]")}>
                <I className="h-6 w-6" strokeWidth={2.1} aria-hidden /><span>{n}</span>
                {!k && need > 0 && <span className="round absolute left-[calc(50%+6px)] top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#c62a20] px-1 text-[12px] leading-none text-white" aria-label={`${need} waiting`}>{need}</span>}
              </NavLink>
            ))}
          </nav>
        )}
      </div>
    </Ctx.Provider>
  );
}
