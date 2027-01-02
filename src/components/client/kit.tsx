import { useEffect, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, MessageCircle } from "lucide-react";
import Seo from "@/components/Seo";
import { Cover } from "@/components/content/bits";
import { useClient } from "@/components/client/ctx";
import { useCovers } from "@/components/client/useCovers";
import { useChatUnread } from "@/hooks/useChatUnread";
import { TONE, type Look, type Post } from "@/lib/clientApp";
import { cn } from "@/lib/utils";

export const initials = (n: string) => n.split(/\s+/).filter((w) => !/^(the|and|of|ltd|limited|uganda)$/i.test(w)).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "99";
const COLOURS = ["#1c6a7c", "#1d6b35", "#7a3f8f", "#8a4b12", "#2c4f9e", "#9a2d4f"];
export const colourOf = (s: string) => COLOURS[[...s].reduce((a, x) => a + x.charCodeAt(0), 0) % COLOURS.length];
export const Badge = ({ name, size = 42 }: { name: string; size?: number }) => <span aria-hidden className="grid shrink-0 place-items-center font-extrabold text-white" style={{ width: size, height: size, borderRadius: size > 39 ? 10 : 9, background: colourOf(name), fontSize: size > 39 ? 15 : 14 }}>{initials(name)}</span>;

/** One page of the client app: the name on top, a way back when you are inside something, and your team one press away. */
export function Page({ title, sub, back, children, bar, wide, deep }: { title: string; sub: string; back?: string; children: ReactNode; /** Stays at the bottom on a phone. */ bar?: ReactNode; /** One column on a computer too. */ wide?: boolean; /** Not in the side menu, so a computer needs the way back too. */ deep?: boolean }) {
  const { c, base } = useClient(), go = useNavigate(), unread = useChatUnread();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [title]);
  const chat = `${base}/chat`, count = unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#c62a20] px-1 text-[12px] font-bold leading-none text-white round">{unread > 99 ? "99+" : unread}</span>;
  return (
    <>
      <Seo title={`${title} · Site 99`} description="Your Site 99 account." path="/portal" noindex />
      <header className="sticky top-0 z-30 flex items-center gap-3 bg-[#f3f3f5] px-[18px] pb-3 pt-[calc(18px+env(safe-area-inset-top))] md:static md:px-9 md:pb-[18px] md:pt-8">
        {back ? <button type="button" onClick={() => (window.history.state?.idx > 0 ? go(-1) : go(back))} aria-label="Back" className={cn("focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-[10px] bg-white", !deep && "md:hidden")}><ChevronLeft className="h-6 w-6" strokeWidth={2.5} aria-hidden /></button> : <span className="md:hidden"><Badge name={c.name} /></span>}
        <div className="min-w-0 flex-1"><h1 className="line-clamp-2 text-[20px] font-extrabold leading-[1.15] tracking-[-0.02em] md:text-[32px] md:tracking-[-0.03em]">{title}</h1><p className="mt-0.5 truncate text-[13px] text-[#5d6070] md:text-[15px]">{sub}</p></div>
        <Link to={chat} aria-label={unread ? `Message your team, ${unread} unread` : "Message your team"} className="focus-ring relative grid h-11 w-11 shrink-0 place-items-center rounded-[10px] bg-white md:hidden"><MessageCircle className="h-[21px] w-[21px]" aria-hidden />{count}</Link>
        <Link to={chat} className="focus-ring relative hidden min-h-[46px] items-center rounded-[9px] bg-white px-[18px] font-bold md:inline-flex">Message your team{count}</Link>
      </header>
      <main className={cn("flex flex-col gap-[14px] px-4 pt-1 md:gap-[18px] md:px-9 md:pb-10 md:pt-0", bar ? "pb-[calc(116px+env(safe-area-inset-bottom))]" : back ? "pb-[calc(28px+env(safe-area-inset-bottom))]" : "pb-[calc(104px+env(safe-area-inset-bottom))]", wide && "md:max-w-[860px]")}>{children}</main>
      {bar}
    </>
  );
}

export const Card = ({ title, side, children, className, id, label }: { title?: ReactNode; side?: ReactNode; children?: ReactNode; className?: string; id?: string; label?: string }) => (
  <section id={id} aria-label={label} className={cn("min-w-0 rounded-[14px] bg-white p-4 md:px-[22px] md:py-5", className)}>
    {title && <div className="flex items-baseline justify-between gap-3"><h2 className="text-[17px] font-extrabold leading-snug md:text-[19px]">{title}</h2>{side}</div>}
    {children}
  </section>
);
export const Dark = ({ children, className, label, green }: { children: ReactNode; className?: string; label?: string; green?: boolean }) => <section aria-label={label} className={cn("min-w-0 rounded-[14px] p-[18px] text-white md:p-[22px]", green ? "bg-[#1d5a34]" : "bg-[#17171b]", className)}>{children}</section>;
export const Soft = ({ children, className }: { children: ReactNode; className?: string }) => <p className={cn("text-[#5d6070]", className)}>{children}</p>;

const BTN = "focus-ring inline-flex min-h-[50px] items-center justify-center gap-2 rounded-[10px] px-5 text-[16px] font-extrabold disabled:opacity-50";
export const btn = { red: cn(BTN, "bg-[#c62a20] text-white"), green: cn(BTN, "bg-[#1d6b35] text-white"), ink: cn(BTN, "bg-[#17171b] text-white"), line: cn(BTN, "border border-[#c9cad2] bg-white text-[#17171b] font-bold"), grey: "focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-[#ececf0] px-[14px] font-bold text-[#17171b] disabled:opacity-50", word: "focus-ring -my-2 rounded-md py-2 font-bold text-[#b3241b]" };
export const field = "focus-ring block w-full rounded-[10px] border border-[#d5d6dd] bg-white px-3 py-2.5 text-[16px] font-medium text-[#17171b] placeholder:text-[#6d7080] md:text-[15px]";

export const Tag = ({ l }: { l: Look }) => <span className="shrink-0 rounded-[6px] px-2 py-[5px] text-[12px] font-bold leading-none" style={{ background: TONE[l.tone].bg, color: TONE[l.tone].fg }}>{l.text}</span>;

export function Art({ p, className }: { p: Post; className?: string }) {
  const url = useCovers([p])[p.id];
  return <span className={cn("relative block shrink-0 overflow-hidden bg-[#17171b]", className)}><Cover id={p.id} src={url} className="!absolute !inset-0 !h-full !w-full !rounded-none !object-cover" /></span>;
}

export const Toggle = ({ name, note, on, set, disabled, first }: { name: string; note?: string; on: boolean; set: (v: boolean) => void; disabled?: boolean; first?: boolean }) => (
  <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => set(!on)} className={cn("focus-ring flex min-h-[52px] w-full items-center justify-between gap-3 py-2 text-left disabled:cursor-default", !first && "border-t border-[#ececf0]")}>
    <span className="min-w-0"><span className={cn("block", note && "font-bold")}>{name}</span>{note && <span className="block text-[13px] text-[#5d6070]">{note}</span>}</span>
    <span aria-hidden className={cn("round relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors", on ? "bg-[#1d6b35]" : "bg-[#8b8d99]")}><span className={cn("round absolute top-[3px] h-6 w-6 rounded-full bg-white transition-[left]", on ? "left-[23px]" : "left-[3px]")} /></span>
  </button>
);
export const Wait = ({ rows = 3 }: { rows?: number }) => <div aria-busy="true" aria-label="Opening" className="grid gap-[14px]">{Array.from({ length: rows }, (_, i) => <div key={i} className={cn("animate-pulse rounded-[14px] bg-white", i ? "h-28" : "h-44")} />)}</div>;
export const PersonRow = ({ name, job }: { name: string; job: string }) => <div className="flex items-center gap-3 pt-3"><Badge name={name} size={38} /><span><b className="block leading-tight">{name}</b><span className="text-[13px] text-[#5d6070]">{job}</span></span></div>;
